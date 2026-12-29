import os
import shutil
import tempfile
import time
from datetime import timedelta
from io import StringIO

from django.core.files.base import ContentFile
from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from accounts.models import User
from exams.models import Exam, ExamSession
from proctoring.models import SuspiciousEvent

from .models import Evidence


class PurgeEvidenceTests(TestCase):
    def setUp(self):
        media = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, media)
        override = override_settings(MEDIA_ROOT=media)
        override.enable()
        self.addCleanup(override.disable)

        student = User.objects.create_user(username="s", password="x", role="STUDENT")
        exam = Exam.objects.create(title="Networks", duration_minutes=10, created_by=student)
        now = timezone.now()
        session = ExamSession.objects.create(
            exam=exam, student=student, started_at=now, ends_at=now + timedelta(minutes=10)
        )
        self.event = SuspiciousEvent.objects.create(
            session=session, event_type="PHONE_DETECTED", severity="HIGH", score=30
        )

    def picture(self, days_old):
        """A saved picture whose row and file are both `days_old`."""
        item = Evidence(event=self.event)
        item.file.save("p.jpg", ContentFile(b"jpg"))
        item.save()
        Evidence.objects.filter(pk=item.pk).update(
            created_at=timezone.now() - timedelta(days=days_old)
        )
        then = time.time() - days_old * 86400
        os.utime(item.file.path, (then, then))
        return item

    def purge(self, **options):
        out = StringIO()
        call_command("purge_evidence", stdout=out, **options)
        return out.getvalue()

    def test_only_old_pictures_go(self):
        old, recent = self.picture(31), self.picture(29)
        self.assertIn("Deleted 1 ", self.purge())
        self.assertEqual(list(Evidence.objects.all()), [recent])
        self.assertFalse(os.path.exists(old.file.path))
        self.assertTrue(os.path.exists(recent.file.path))
        # The flag and the decision on it stay.
        self.assertTrue(SuspiciousEvent.objects.filter(pk=self.event.pk).exists())

    def test_pictures_of_a_deleted_flag_go_too(self):
        old, recent = self.picture(31), self.picture(29)
        self.event.delete()
        self.assertIn("Deleted 1 ", self.purge())
        self.assertFalse(os.path.exists(old.file.path))
        self.assertTrue(os.path.exists(recent.file.path))

    def test_dry_run_deletes_nothing(self):
        old = self.picture(31)
        self.assertIn("Would delete 1 ", self.purge(dry_run=True))
        self.assertTrue(Evidence.objects.filter(pk=old.pk).exists())
        self.assertTrue(os.path.exists(old.file.path))

    @override_settings(EVIDENCE_RETENTION_DAYS=7)
    def test_uses_the_configured_period(self):
        self.picture(8)
        self.assertIn("Deleted 1 picture(s) older than 7 days", self.purge())

    def test_refuses_a_period_that_would_delete_everything(self):
        with self.assertRaises(CommandError):
            self.purge(days=0)

    def test_nothing_saved_yet(self):
        self.assertIn("Deleted 0 ", self.purge())
