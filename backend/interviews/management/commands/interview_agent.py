import asyncio
import logging

from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Runs the live voice interviewer (LiveKit agent). Keep it running beside the web server."

    # The checks import every URL module, and with them the proctoring models.
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument("--host", default="127.0.0.1", help="Health check address")
        parser.add_argument("--port", type=int, default=8091, help="Health check port")

    def handle(self, *args, **options):
        from django.conf import settings

        names = ("LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET", "DEEPGRAM_API_KEY")
        missing = [name for name in names if not getattr(settings, name)]
        if missing:
            raise CommandError(f"Set {', '.join(missing)} in .env first.")

        logging.basicConfig(level=logging.WARNING, format="%(asctime)s %(levelname)s %(message)s")
        logging.getLogger("livekit.agents").setLevel(logging.INFO)
        # The WebRTC library reports routine negotiation as errors.
        logging.getLogger("livekit").addFilter(
            lambda record: not record.getMessage().startswith("libwebrtc:")
        )

        from interviews.voice_agent import build_server

        async def serve():
            server = build_server(options["host"], options["port"])
            try:
                await server.run()
            finally:
                await server.aclose()

        self.stdout.write("Voice interviewer starting. Press Ctrl+C to stop.")
        try:
            asyncio.run(serve())
        except KeyboardInterrupt:
            self.stdout.write("Voice interviewer stopped.")
