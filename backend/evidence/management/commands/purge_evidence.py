from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from evidence.models import Evidence

FILE = Evidence._meta.get_field("file")


class Command(BaseCommand):
    help = "Delete flag pictures older than the retention period."

    def add_arguments(self, parser):
        parser.add_argument("--days", type=int, default=settings.EVIDENCE_RETENTION_DAYS)
        parser.add_argument(
            "--dry-run", action="store_true", help="Count the pictures and delete nothing."
        )

    def handle(self, *args, days, dry_run, **options):
        # Zero would wipe the evidence of an exam that is still running.
        if days < 1:
            raise CommandError("--days must be at least 1.")
        cutoff = timezone.now() - timedelta(days=days)

        old = list(Evidence.objects.filter(created_at__lt=cutoff))
        loose = self.loose_files(cutoff)
        if not dry_run:
            # The file goes first: if that fails the row is still here, and the
            # next run tries again instead of losing track of the picture.
            for item in old:
                item.file.delete(save=False)
                item.delete()
            for name in loose:
                FILE.storage.delete(name)

        self.stdout.write(
            f"{'Would delete' if dry_run else 'Deleted'} {len(old) + len(loose)} "
            f"picture(s) older than {days} days."
        )

    def loose_files(self, cutoff):
        """Old pictures whose flag is gone. Deleting a flag leaves its files behind."""
        folder = FILE.upload_to.rstrip("/")
        try:
            names = FILE.storage.listdir(folder)[1]
        except FileNotFoundError:
            return []
        known = set(Evidence.objects.values_list("file", flat=True))
        paths = (f"{folder}/{name}" for name in names)
        return [
            path
            for path in paths
            if path not in known and FILE.storage.get_modified_time(path) < cutoff
        ]
