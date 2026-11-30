#!/bin/sh
# Container entrypoint: wait for dependencies, bring the schema up to date,
# then hand over to daphne. Everything here is idempotent so the container
# can be restarted freely.
set -eu

DATABASE_HOST="${DATABASE_HOST:-db}"
DATABASE_PORT="${DATABASE_PORT:-5432}"

wait_for() {
  host="$1"; port="$2"; label="$3"
  echo "entrypoint: waiting for ${label} at ${host}:${port}"
  i=0
  while [ "$i" -lt 60 ]; do
    if python -c "
import socket, sys
try:
    socket.create_connection(('${host}', ${port}), timeout=2).close()
except OSError:
    sys.exit(1)
" 2>/dev/null; then
      echo "entrypoint: ${label} is up"
      return 0
    fi
    i=$((i + 1))
    sleep 2
  done
  echo "entrypoint: ${label} did not come up within 120s" >&2
  return 1
}

wait_for "$DATABASE_HOST" "$DATABASE_PORT" postgres

echo "entrypoint: applying migrations"
python manage.py migrate --noinput

echo "entrypoint: collecting static files"
python manage.py collectstatic --noinput --clear

# Seeding is opt-in and idempotent. The sample-exam script needs a PROCTOR to
# own the exam, and createsuperuser would make a STUDENT (the model default),
# so the proctor is created explicitly here.
if [ "${BOOTSTRAP_PROCTOR:-0}" = "1" ]; then
  echo "entrypoint: ensuring bootstrap proctor exists"
  python manage.py shell -c "
import os
from accounts.models import User

username = os.environ['BOOTSTRAP_PROCTOR_USERNAME']
password = os.environ['BOOTSTRAP_PROCTOR_PASSWORD']
user, created = User.objects.get_or_create(
    username=username,
    defaults={
        'role': User.Role.PROCTOR,
        'full_name': 'VigilEye Proctor',
        'email': os.environ.get('BOOTSTRAP_PROCTOR_EMAIL', ''),
        'is_staff': True,
        'is_superuser': True,
    },
)
if created:
    user.set_password(password)
    user.save()
    print('created proctor', username)
else:
    print('proctor already present, password left unchanged')
"
fi

if [ "${SEED_SAMPLE_EXAM:-0}" = "1" ]; then
  echo "entrypoint: seeding sample exam"
  python seed_sample_exam.py || echo "entrypoint: seed skipped ($?)"
fi

echo "entrypoint: starting daphne"
exec daphne -b 0.0.0.0 -p 8000 config.asgi:application
