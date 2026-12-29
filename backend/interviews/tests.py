import asyncio
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import requests
from asgiref.sync import async_to_sync
from channels.testing import WebsocketCommunicator
from django.core.cache import cache
from django.test import SimpleTestCase, TransactionTestCase, override_settings
from livekit.api import TokenVerifier
from rest_framework.test import APIClient, APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from accounts.models import User

from . import bank, engine, llm, speech, workspace
from .models import Interview, InterviewItem

BRIEF = {
    "statement": "Build it.",
    "example": "in -> out",
    "starter_code": "def solve():\n    pass",
    "language": "python",
    "runnable": True,
}
JOB_FIELDS = ("bank_number", "skill", "question")


class FakeLLM:
    """Stands in for llm.ask; `turns` are the assessments to hand out in order."""

    def __init__(self, *turns, score=8, questions=()):
        self.turns = list(turns)
        self.questions = questions
        self.score = score
        self.calls = []

    def __call__(self, system, user, name, schema, **kwargs):
        self.calls.append((name, user))
        if name == "turn":
            assessment = self.turns.pop(0)
            if isinstance(assessment, Exception):
                raise assessment
            return {"assessment": assessment, "reply": f"reply to {assessment}"}
        if name == "brief":
            return dict(BRIEF)
        if name == "job_questions":
            return {"questions": [dict(zip(JOB_FIELDS, q)) for q in self.questions]}
        if name == "evaluation":
            return {"score": self.score, "went_well": ["a"], "missing": ["b"], "model_answer": "m"}
        return {"summary": "s", "strengths": [], "improvements": []}


class BankTests(SimpleTestCase):
    def test_every_numbered_line_becomes_a_question(self):
        numbered = [
            line
            for line in bank.BANK_PATH.read_text(encoding="utf-8").splitlines()
            if line[:1].isdigit() and ". " in line[:5]
        ]
        questions = bank.all_questions()
        self.assertEqual(len(questions), len(numbered))
        self.assertEqual(len({q.key for q in questions}), len(questions))

    def test_every_topic_kind_and_difficulty_has_questions(self):
        for topic in bank.TOPIC_LABELS:
            for kind in (bank.THEORY, bank.CODING, bank.SYSTEM_DESIGN):
                for level in (bank.EASY, bank.MEDIUM, bank.HARD):
                    self.assertTrue(bank.find(kind, level, [topic]), (topic, kind, level))

    def test_markdown_escapes_are_removed(self):
        parsed = bank.parse_bank("## SQL\n### Coding (queries)\n#### Easy\n1. Use lru\\_cache.\n")
        self.assertEqual(parsed[0].text, "Use lru_cache.")

    def test_pick_prefers_unseen_questions(self):
        pool = bank.find(bank.SYSTEM_DESIGN, bank.EASY)
        unseen = pool[:3]
        seen = {q.key for q in pool[3:]}
        picked = bank.pick(bank.SYSTEM_DESIGN, bank.EASY, [], 3, seen)
        self.assertEqual({q.key for q in picked}, {q.key for q in unseen})


class HelperTests(SimpleTestCase):
    def test_spoken_text_reads_like_speech(self):
        self.assertEqual(
            speech.spoken_text("`__str__` vs `*args`, append()?\n```\ncode\n```"),
            "dunder str versus args, append?",
        )

    def test_diagram_as_text_names_components(self):
        text = workspace.as_text(
            {
                "nodes": [
                    {"id": "a", "type": "service", "label": "API", "x": 0, "y": 0},
                    {"id": "b", "type": "cache", "label": "Redis", "x": 0, "y": 0},
                ],
                "edges": [{"id": "e", "source": "a", "target": "b", "label": "reads"}],
                "notes": "",
            }
        )
        self.assertIn("- API -> Redis: reads", text)

    @override_settings(OPENAI_API_KEY="o", GROQ_API_KEY="g")
    def test_groq_answers_when_openai_fails(self):
        class Good:
            def raise_for_status(self):
                pass

            def json(self):
                return {"choices": [{"message": {"content": '{"x": "ok"}'}}]}

        with patch("interviews.llm.requests.post") as post:
            post.side_effect = [requests.ConnectionError(), Good()]
            result = llm.ask("s", "u", "n", llm.strict_object(x={"type": "string"}))
        self.assertEqual(result, {"x": "ok"})
        self.assertEqual(post.call_args.args[0], llm.GROQ_URL)


class InterviewApiTests(APITestCase):
    def setUp(self):
        cache.clear()  # throttle counters
        self.user = User.objects.create_user("cand")
        self.client.force_authenticate(self.user)

    def use(self, fake):
        patcher = patch("interviews.engine.llm.ask", fake)
        patcher.start()
        self.addCleanup(patcher.stop)
        return fake

    def start(self, kind="THEORY", count=2):
        response = self.client.post(
            "/api/interviews/", {"kind": kind, "difficulty": "EASY", "count": count}, format="json"
        )
        self.assertEqual(response.status_code, 201, response.data)
        return response.data

    def answer(self, data, text="my answer", **extra):
        return self.client.post(
            f"/api/interviews/{data['id']}/answer/",
            {"text": text, "last_message_id": data["messages"][-1]["id"], **extra},
            format="json",
        )

    def kinds(self, data):
        return [m["kind"] for m in data["messages"]]

    def test_start_asks_the_first_question_word_for_word(self):
        data = self.start()
        self.assertEqual(self.kinds(data), ["QUESTION"])
        self.assertEqual(data["question_count"], 2)
        self.assertEqual(len(data["items"]), 1)  # the next question is not leaked
        self.assertIn(data["messages"][0]["text"], {q.text for q in bank.find("THEORY", "EASY")})

    def test_correct_answer_moves_to_the_next_question(self):
        self.use(FakeLLM("correct"))
        data = self.answer(self.start()).data
        self.assertEqual(self.kinds(data), ["QUESTION", "ANSWER", "REMARK", "QUESTION"])

    def test_wrong_answers_get_two_follow_ups_then_move_on(self):
        self.use(FakeLLM("incorrect", "partial", "incorrect"))
        data = self.start()
        for _ in range(3):
            data = self.answer(data).data
        self.assertEqual(
            self.kinds(data),
            ["QUESTION", "ANSWER", "FOLLOW_UP", "ANSWER", "FOLLOW_UP", "ANSWER", "REMARK", "QUESTION"],
        )

    def test_clarifications_do_not_use_up_follow_ups(self):
        self.use(FakeLLM("clarification", "partial"))
        data = self.answer(self.answer(self.start()).data).data
        self.assertEqual(self.kinds(data)[2:], ["REMARK", "ANSWER", "FOLLOW_UP"])
        self.assertEqual(InterviewItem.objects.get(order=0, interview=data["id"]).follow_ups, 1)

    def test_model_outage_keeps_the_answer_and_moves_on(self):
        self.use(FakeLLM(llm.LLMUnavailable()))
        data = self.answer(self.start(), "kept").data
        self.assertFalse(data["assessed"])
        self.assertEqual(data["messages"][1]["text"], "kept")
        self.assertEqual(self.kinds(data)[-1], "QUESTION")

    def test_stale_or_repeated_submit_is_rejected(self):
        self.use(FakeLLM("correct"))
        data = self.start()
        self.answer(data)
        self.assertEqual(self.answer(data).status_code, 409)

    def test_reply_is_dropped_if_the_candidate_finished_meanwhile(self):
        data = self.start()
        interview = Interview.objects.get(pk=data["id"])

        def finish_first(*args, **kwargs):
            engine.end(interview)
            return {"assessment": "correct", "reply": "late"}

        self.use(finish_first)
        self.assertEqual(self.kinds(self.answer(data).data), ["QUESTION", "ANSWER"])

    def test_empty_answer_is_refused(self):
        self.assertEqual(self.answer(self.start(), "  ").status_code, 400)

    def test_code_reaches_the_interviewer_and_untouched_work_survives(self):
        fake = self.use(FakeLLM("partial"))
        data = self.start("CODING", 1)
        self.assertEqual(data["items"][0]["starter_code"], BRIEF["starter_code"])
        data = self.answer(data, "", workspace={"code": "return 42", "output": "42"}).data
        self.assertIn("return 42", dict(fake.calls)["turn"])
        self.assertTrue(data["messages"][1]["has_workspace"])
        self.assertEqual(data["items"][0]["workspace"]["code"], "return 42")

    def test_briefs_are_written_once_per_question(self):
        fake = self.use(FakeLLM())
        everything = len(bank.find("SYSTEM_DESIGN", "EASY", ["sql"]))
        for _ in range(2):
            self.client.post(
                "/api/interviews/",
                {"kind": "SYSTEM_DESIGN", "difficulty": "EASY", "topics": ["sql"]},
                format="json",
            )
        self.assertEqual(len(fake.calls), everything)

    JOB = {
        "job_title": "Backend Developer",
        "company": "Acme",
        "job_description": "You will own our Celery queues.",
    }

    def start_for_job(self, count=2, **extra):
        payload = {"kind": "THEORY", "difficulty": "EASY", "count": count, **self.JOB, **extra}
        return self.client.post("/api/interviews/", payload, format="json")

    def asked(self, response):
        return list(
            InterviewItem.objects.filter(interview=response.data["id"]).values_list(
                "question", flat=True
            )
        )

    def test_job_questions_are_written_or_taken_from_the_bank(self):
        fake = self.use(
            FakeLLM(
                questions=[
                    (-1, "Celery", "How do you make a Celery task safe to run twice?"),
                    (0, "Python", ""),
                    # None of these may reach the interview.
                    (0, "Python", ""),
                    (9999, "Python", ""),
                    (-1, "Celery", "  "),
                    (-1, "Celery", "x" * 5000),
                ]
            )
        )
        response = self.start_for_job(count=3)
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["job_title"], "Backend Developer")
        self.assertNotIn("job_description", response.data)
        self.assertEqual(response.data["items"][0]["topic_label"], "Celery")

        asked = self.asked(response)
        in_bank = {q.text for q in bank.find("THEORY", "EASY")}
        self.assertEqual(asked[0], "How do you make a Celery task safe to run twice?")
        self.assertLessEqual(set(asked[1:]), in_bank)  # the last one fills the gap
        self.assertEqual(len(set(asked)), 3)

        prompt = dict(fake.calls)["job_questions"]
        self.assertIn("own our Celery queues", prompt)
        self.assertIn("Asked before:\nnothing", prompt)
        self.start_for_job()
        self.assertIn("Asked before:\nHow do you make a Celery", dict(fake.calls)["job_questions"])

    def test_job_coding_question_gets_a_brief(self):
        self.use(FakeLLM(questions=[(-1, "React hooks", "Write a hook that debounces a value.")]))
        data = self.start_for_job(kind="CODING", count=1).data
        self.assertEqual(data["items"][0]["starter_code"], BRIEF["starter_code"])
        self.assertIn("debounces a value.\n\nBuild it.", data["messages"][0]["text"])

    def test_job_interview_still_starts_without_the_model(self):
        with patch("interviews.engine.llm.ask", side_effect=llm.LLMUnavailable):
            first, second = self.start_for_job(count=10), self.start_for_job(count=10)
        self.assertEqual(len(set(self.asked(first))), 10)
        # New bank questions are used up before any comes back.
        self.assertFalse(set(self.asked(first)) & set(self.asked(second)))

    def test_no_job_means_no_model_call(self):
        fake = self.use(FakeLLM())
        self.start()
        self.assertEqual(fake.calls, [])

    def test_job_reaches_the_follow_ups_and_the_report(self):
        fake = self.use(FakeLLM("correct"))
        data = self.answer(self.start_for_job().data).data
        report = self.client.post(f"/api/interviews/{data['id']}/finish/").data
        calls = dict(fake.calls)
        self.assertIn("Job title: Backend Developer", calls["turn"])
        self.assertNotIn("Celery", calls["turn"])  # the full advert is not resent every turn
        self.assertNotIn("<job>", calls["evaluation"])  # a job must not move the marks
        self.assertIn("Celery", calls["summary"])
        self.assertEqual(report["job_description"], self.JOB["job_description"])

    def test_overlong_job_description_is_refused(self):
        self.assertEqual(self.start_for_job(job_description="x" * 10_001).status_code, 400)

    def test_report_scores_answers_and_skips(self):
        self.use(FakeLLM("correct", score=8))
        data = self.answer(self.start()).data
        skipped = self.client.post(
            f"/api/interviews/{data['id']}/skip/",
            {"last_message_id": data["messages"][-1]["id"]},
            format="json",
        ).data
        self.assertEqual(self.kinds(skipped)[-1], "SKIP")
        report = self.client.post(f"/api/interviews/{data['id']}/finish/").data
        self.assertEqual([i["evaluation"]["score"] for i in report["items"]], [8, 0])
        self.assertEqual(report["score"], 40)
        self.assertEqual(self.client.get(f"/api/interviews/{data['id']}/report/").data, report)

    def test_ending_early_does_not_score_the_open_question(self):
        self.use(FakeLLM("correct", score=10))
        data = self.answer(self.start(count=3)).data
        report = self.client.post(f"/api/interviews/{data['id']}/finish/").data
        self.assertEqual([i["evaluation"]["score"] for i in report["items"]], [10, None])
        self.assertEqual(report["score"], 100)
        self.assertEqual(report["question_count"], 3)

    def test_failed_report_can_be_retried(self):
        data = self.start()
        with patch("interviews.engine.llm.ask", side_effect=llm.LLMUnavailable):
            response = self.client.post(f"/api/interviews/{data['id']}/finish/")
        self.assertEqual(response.status_code, 503)
        self.use(FakeLLM())
        response = self.client.post(f"/api/interviews/{data['id']}/finish/")
        self.assertEqual(response.status_code, 200)
        self.assertIsNotNone(response.data["report"])

    def test_interviews_are_private_to_their_owner_and_to_students(self):
        data = self.start()
        for role in (User.Role.STUDENT, User.Role.PROCTOR):
            other = User.objects.create_user(f"other-{role}", role=role)
            client = APIClient()
            client.force_authenticate(other)
            message = data["messages"][0]["id"]
            for path in ("", "report/", f"messages/{message}/audio/"):
                self.assertIn(
                    client.get(f"/api/interviews/{data['id']}/{path}").status_code, (403, 404)
                )

    def test_candidate_messages_cannot_be_spoken(self):
        self.use(FakeLLM("correct"))
        data = self.answer(self.start()).data
        url = f"/api/interviews/{data['id']}/messages/{data['messages'][1]['id']}/audio/"
        self.assertEqual(self.client.get(url).status_code, 404)


@override_settings(LIVEKIT_URL="wss://x", LIVEKIT_API_KEY="k", LIVEKIT_API_SECRET="s" * 32)
class VoiceCallTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user("cand")
        self.client.force_authenticate(self.user)
        self.interview = engine.start(self.user, "THEORY", "EASY", [], 1)
        self.url = f"/api/interviews/{self.interview.pk}/voice/"

    def test_token_opens_one_private_room_with_the_agent(self):
        with patch("interviews.voice._agent_is_up", return_value=True):
            response = self.client.post(self.url)
        self.assertEqual(response.data["url"], "wss://x")
        claims = TokenVerifier("k", "s" * 32).verify(response.data["token"])
        self.assertTrue(claims.video.room.startswith(f"interview-{self.interview.pk}-"))
        self.assertEqual(claims.video.can_publish_sources, ["microphone"])
        dispatch = claims.room_config.agents[0]
        self.assertEqual(json.loads(dispatch.metadata), {"interview": self.interview.pk})

    def test_falls_back_when_the_agent_is_down_or_unconfigured(self):
        with patch("interviews.voice.requests.get", side_effect=requests.ConnectionError):
            self.assertEqual(self.client.post(self.url).status_code, 503)
        with override_settings(LIVEKIT_API_SECRET=""):
            self.assertEqual(self.client.post(self.url).status_code, 503)

    def test_only_the_owner_of_an_active_interview_can_call(self):
        other = APIClient()
        other.force_authenticate(User.objects.create_user("other"))
        self.assertEqual(other.post(self.url).status_code, 404)
        engine.end(self.interview)
        self.assertEqual(self.client.post(self.url).status_code, 404)


@override_settings(SARVAM_API_KEY="k", SARVAM_VOICE="roopa_en_conversational", DEEPGRAM_API_KEY="d")
class IndianVoiceTests(SimpleTestCase):
    def setUp(self):
        resting = patch("interviews.speech._sarvam_back_at", 0.0)
        resting.start()
        self.addCleanup(resting.stop)

    def test_speaks_with_the_configured_indian_voice(self):
        with patch("interviews.speech.requests.post") as post:
            post.return_value.content = b"audio"
            self.assertEqual(speech.synthesize("Why `select_related`?"), b"audio")
        self.assertIn("api.sarvam.ai", post.call_args.args[0])
        body = post.call_args.kwargs["json"]
        self.assertEqual(body["speaker"], "roopa_en_conversational")
        self.assertEqual(body["text"], "Why select related?")

    def test_switches_to_deepgram_when_credits_run_out_then_tries_sarvam_again(self):
        refused = MagicMock()
        refused.raise_for_status.side_effect = requests.HTTPError(
            "402", response=MagicMock(status_code=402)
        )
        deepgram = MagicMock(content=b"deepgram")
        sarvam = MagicMock(content=b"sarvam")
        with patch(
            "interviews.speech.requests.post", side_effect=[refused, deepgram, deepgram, sarvam]
        ) as post, patch("interviews.speech.time.monotonic") as clock:
            clock.return_value = 1000
            with self.assertLogs("interviews.speech", "WARNING"):
                self.assertEqual(speech.synthesize("One"), b"deepgram")
            clock.return_value = 1800
            self.assertEqual(speech.synthesize("Two"), b"deepgram")
            self.assertEqual(post.call_count, 3)  # Sarvam was not asked again
            clock.return_value = 1901
            self.assertEqual(speech.synthesize("Three"), b"sarvam")

    def test_live_audio_survives_uneven_network_chunks(self):
        from .voice_agent import _frames

        audio = bytes(range(250)) * 40
        stream = MagicMock()
        stream.iter_content.return_value = iter([audio[:7], audio[7:6001], audio[6001:]])

        async def collect():
            return [frame async for frame in _frames(stream)]

        frames = async_to_sync(collect)()
        self.assertEqual([f.samples_per_channel for f in frames], [2400, 2400, 200])
        self.assertEqual(b"".join(bytes(f.data.cast("b")) for f in frames), audio)
        stream.close.assert_called_once()


@override_settings(SARVAM_API_KEY="")
class VoiceAgentTests(TransactionTestCase):
    """The agent's own rules, with LiveKit's session replaced."""

    def make_call(self, interview_id=0, user_state="listening"):
        from .voice_agent import Call

        session = MagicMock(user_state=user_state)
        session.commit_user_turn = AsyncMock()
        session.say.return_value.wait_for_playout = AsyncMock()
        session.say.return_value.interrupted = False
        call = Call(MagicMock(), interview_id, session)
        call.sent = []

        async def send(**message):
            call.sent.append(message)

        call.send = send
        return call

    def test_only_this_interviews_questions_can_be_spoken(self):
        user = User.objects.create_user("cand")
        mine = engine.start(user, "THEORY", "EASY", [], 1)
        other = engine.start(user, "THEORY", "EASY", [], 1)
        ids = [mine.messages.first().pk, other.messages.first().pk]
        call = self.make_call(mine.pk)
        async_to_sync(call.speak)(ids)
        self.assertEqual(call.session.say.call_count, 1)
        self.assertEqual([m["id"] for m in call.sent], [ids[0], None])

    def test_a_failed_line_still_opens_the_microphone(self):
        user = User.objects.create_user("cand")
        interview = engine.start(user, "THEORY", "EASY", [], 1)
        call = self.make_call(interview.pk)
        call.session.say.side_effect = RuntimeError("session closing")
        with self.assertLogs("interviews.voice_agent", "ERROR"):
            async_to_sync(call.speak)([interview.messages.first().pk])
        self.assertEqual(call.sent[-1], {"type": "speaking", "id": None})

    def test_send_waits_for_the_phrase_after_the_first_settled_one(self):
        async def scenario():
            call = self.make_call()
            call.on_transcript(SimpleNamespace(transcript="It depends.", is_final=True))
            finalizing = asyncio.create_task(call.finalize())
            await asyncio.sleep(0.1)
            call.on_transcript(SimpleNamespace(transcript="And the", is_final=False))
            await asyncio.sleep(0.6)
            call.on_transcript(SimpleNamespace(transcript="And the main thing", is_final=True))
            await finalizing
            return call.sent

        sent = async_to_sync(scenario)()
        self.assertEqual(sent[-1], {"type": "finalized"})
        self.assertEqual(sent[-2]["text"], "And the main thing")
        self.assertEqual([m["type"] for m in sent].count("finalized"), 1)

    def test_send_is_immediate_when_nothing_is_being_said(self):
        call = self.make_call()
        call.session.commit_user_turn.side_effect = lambda **_: self.assertEqual(
            call.sent, [{"type": "finalized"}]
        )
        async_to_sync(call.finalize)()
        self.assertEqual(call.sent, [{"type": "finalized"}])


class FakeUpstream:
    """A Deepgram socket: records what it is sent and replays queued results."""

    def __init__(self):
        self.sent = []
        self.incoming = asyncio.Queue()

    async def send(self, data):
        self.sent.append(data)

    async def close(self):
        pass

    def __aiter__(self):
        return self

    async def __anext__(self):
        return await self.incoming.get()


@override_settings(DEEPGRAM_API_KEY="k")
class TranscriptionTests(TransactionTestCase):
    def setUp(self):
        self.user = User.objects.create_user("cand")
        self.interview = engine.start(self.user, "THEORY", "EASY", [], 1)

    def socket(self, user, rate=48000):
        from config.asgi import application

        token = AccessToken.for_user(user)
        return WebsocketCommunicator(
            application, f"/ws/interviews/{self.interview.pk}/transcribe/?token={token}&rate={rate}"
        )

    async def test_audio_goes_up_and_transcripts_come_back(self):
        upstream = FakeUpstream()

        async def connect(url, **kwargs):
            self.assertIn("sample_rate=48000", url)
            return upstream

        with patch("interviews.consumers.connect", connect):
            socket = self.socket(self.user)
            self.assertTrue((await socket.connect())[0])
            self.assertEqual((await socket.receive_json_from())["type"], "ready")
            await socket.send_to(bytes_data=b"\x00\x01")
            await socket.send_to(text_data="finalize")
            for _ in range(200):
                if len(upstream.sent) == 2:
                    break
                await asyncio.sleep(0.01)
            await upstream.incoming.put(
                json.dumps(
                    {
                        "type": "Results",
                        "is_final": True,
                        "from_finalize": True,
                        "channel": {"alternatives": [{"transcript": "a list is mutable"}]},
                    }
                )
            )
            message = await socket.receive_json_from()
            self.assertEqual(message["text"], "a list is mutable")
            self.assertTrue(message["finalized"])
            self.assertEqual(upstream.sent, [b"\x00\x01", '{"type": "Finalize"}'])
            await socket.disconnect()

    async def test_someone_elses_interview_is_refused(self):
        from channels.db import database_sync_to_async

        other = await database_sync_to_async(User.objects.create_user)("other")
        self.assertFalse((await self.socket(other).connect())[0])

    async def test_provider_failure_is_reported(self):
        async def connect(url, **kwargs):
            raise OSError

        with patch("interviews.consumers.connect", connect):
            socket = self.socket(self.user)
            await socket.connect()
            self.assertEqual((await socket.receive_json_from())["type"], "error")
