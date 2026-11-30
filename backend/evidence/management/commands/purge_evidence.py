from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from evidence.models import Evidence


class Command(BaseCommand):
    help = "Delete evidence files older than the retention period."

    def add_arguments(self, parser):
        parser.add_argument("--days", type=int, default=30)

    def handle(self, *args, **options):
        cutoff = timezone.now() - timedelta(days=options["days"])
        qs = Evidence.objects.filter(created_at__lt=cutoff)
        count = qs.count()
        for item in qs:
            item.file.delete(save=False)
        qs.delete()
        self.stdout.write(self.style.SUCCESS(
            f"Purged {count} evidence file(s) older than {options['days']} days."
        ))
