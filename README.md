<img src="frontend/src/assets/ovynai-logo.svg" alt="OvynAI" width="260">

# OvynAI

OvynAI is a web app with two parts:

- **Online exam proctoring.** Students sit a timed exam while the app watches the webcam, microphone and browser. It turns what it sees into a score with evidence, and a human proctor makes every decision.
- **AI mock interviews.** Students practise backend interviews out loud. An AI interviewer asks questions, listens, follows up on weak answers and writes a report.

This is a working prototype. The screenshots below are the real interface, filled with made-up people and a drawn camera picture.

![Landing page: "Practise the interview out loud"](.github/screenshots/landing.webp)

**Contents:** [Exam proctoring](#exam-proctoring) · [AI mock interviews](#ai-mock-interviews) · [How it works](#how-it-works) · [Run it locally](#run-it-locally) · [Deploy](#deploy) · [Privacy](#privacy) · [Limits](#limits)

## Exam proctoring

### For students

1. Create an account. Nothing asks for your camera yet.
2. Open an exam. The first time, you give consent and set up a face check with three quick photos. Then the app checks your browser, camera and microphone before it lets you start.
3. Answer in fullscreen. Answers save as you choose them, and the exam submits itself when time runs out.
4. See your result and a list of anything that was flagged. You can add your own explanation to each flag.

| Dashboard | Exam |
| --- | --- |
| ![Student dashboard with available exams](.github/screenshots/student-dashboard.webp) | ![Exam question with the camera panel](.github/screenshots/exam.webp) |

### For proctors

The console lists every session, with the highest score first, and updates live. Opening a session shows the latest camera picture, what makes up the score, and a timeline of flags. Each flag has a short strip of frames from before and after it, and the proctor confirms or dismisses it.

![Proctor console listing students by score](.github/screenshots/proctor-console.webp)

![One student's exam, with the latest picture, the score and the list of flags](.github/screenshots/proctor-session.webp)

There is also a page of answer analytics for each exam. It points out pairs of students who share unusual wrong answers, and very fast correct answers to hard questions.

### What gets flagged

| Source | Flags |
| --- | --- |
| Identity | A different face from the enrolled one, or a failed "turn your head" check |
| Camera | No face, more than one person, a phone, a book, looking away, camera turned off, a virtual camera |
| Microphone | Speech, a voice while the student's lips are still, microphone turned off |
| Browser | Switching tab or window, leaving fullscreen, copy, paste, print, screenshot keys, a second monitor |
| Answers | Several answers given too quickly |

### How the score works

Each kind of flag has a fixed weight, for example 30 for a phone and 15 for looking away. The score adds up flags from the last 60 seconds and stops at 100. Some combinations add extra points, such as a phone together with looking away.

- **Normal** is below 30, **Medium** is 30 to 59, and **High** is 60 or more.
- Browser flags add at most 50 points, so browser activity alone never reaches High.
- An open-book profile ignores books and looking away.

The rules are plain Python you can read and change: [`scoring.py`](backend/proctoring/scoring.py) and [`thresholds.py`](backend/proctoring/thresholds.py).

## AI mock interviews

OvynAI first asks if you have a job in mind. If you do, add the job title, the company and the job description, and it writes questions about that job, using ones from its question bank where they fit. Then choose theory, coding or system design, a difficulty and a length of 30, 45 or 60 minutes. The interviewer greets you, keeps asking until the time is up, and then says goodbye. Without a job you also choose the topics, and questions are picked at random from the [bank of 464](backend/interviews/question_bank.md) on Python, Django, Django REST Framework, SQL and general backend.

![Interview setup page](.github/screenshots/interview-setup.webp)

**Theory** is hands-free. The interviewer reads the question, your microphone opens by itself, and your answer is sent a few seconds after you stop talking. If something is missing, the interviewer asks up to two follow-up questions. You can also type.

![Theory interview showing the conversation and live transcription](.github/screenshots/interview-theory.webp)

**Coding** gives you an editor, and Python questions can be run in the browser. **System design** gives you a whiteboard. In both, the microphone stays on while you work and you press Send when you are ready.

| Coding | System design |
| --- | --- |
| ![Coding interview with an editor and program output](.github/screenshots/interview-coding.webp) | ![System design interview with a whiteboard](.github/screenshots/interview-design.webp) |

The **report** gives a score out of 100, what went well, what to work on, and a model answer beside your own words for each question.

![Interview report with score and feedback](.github/screenshots/interview-report.webp)

Mock interviews are separate from exams. They need no face check and do not affect exam results.

## How it works

```mermaid
flowchart LR
  B["Browser<br/>React"] -->|"REST + WebSocket"| D["Django<br/>Channels, Daphne"]
  D --> DB[("SQLite or<br/>PostgreSQL")]
  D -.-> R[("Redis<br/>production")]
  D --> CV["Vision and audio models<br/>on the server"]
  D --> AI["OpenAI<br/>Groq as backup"]
  B <-->|"live voice"| LK["LiveKit"]
  LK <--> A["Voice agent"]
  A --> S["Deepgram: speech to text<br/>Sarvam: interviewer voice"]
```

During an exam the browser sends about one camera frame a second, plus audio, over a WebSocket. The server analyses them and pushes new flags to the proctor's screen.

| Part | Built with |
| --- | --- |
| Frontend | React 19, Vite, Radix Themes, CodeMirror, React Flow, Pyodide |
| Backend | Python 3.10, Django 5.2, Django REST Framework, Channels, JWT login |
| Face and gaze | YuNet, SFace and MediaPipe Face Landmarker |
| Phones, books, people | YOLOv8n |
| Speech detection | WebRTC VAD |
| Interview AI | OpenAI, with Groq as backup |
| Interview voice | LiveKit, Deepgram for speech to text, Sarvam for the interviewer's voice with Deepgram as backup |

```
backend/
  accounts/     users, roles, face enrolment
  exams/        exams, sessions, answers, analytics
  proctoring/   detectors, flags, scoring, live WebSockets
  evidence/     frames saved around each flag
  interviews/   question bank, AI interviewer, voice agent
frontend/src/   pages, components, services
deploy/         Docker Compose and Caddy
```

## Run it locally

You need **Python 3.10**, **Node.js 22** and **Chrome or Edge**. SQLite is used by default, so there is no database to install.

### 1. Backend

```bash
git clone https://github.com/UttamKuma04/VigilEye.git ovynai
cd ovynai/backend

python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # Windows: copy .env.example .env
```

Download the four model files (about 50 MB) into `backend/ml_models/`. They are not in the repository. In Windows PowerShell, type `curl.exe` instead of `curl`.

```bash
mkdir ml_models
curl -L -o ml_models/face_detection_yunet_2023mar.onnx https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx
curl -L -o ml_models/face_recognition_sface_2021dec.onnx https://github.com/opencv/opencv_zoo/raw/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx
curl -L -o ml_models/face_landmarker.task https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
curl -L -o ml_models/yolov8n.pt https://github.com/ultralytics/assets/releases/download/v8.3.0/yolov8n.pt
```

Then start the server:

```bash
python manage.py migrate
python manage.py runserver
```

### 2. Frontend

In a second terminal, from the `ovynai` folder:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>.

### 3. Add an exam

1. Register an account with the **Proctor** role.
2. In `backend/`, run `python seed_sample_exam.py` to add a three-question sample exam.
3. Register a second account as a **Student** to take it.

To write your own exams, run `python manage.py createsuperuser` and use <http://localhost:8000/admin/>.

### 4. Turn on interviews (optional)

Exams work without any API keys. For interviews, add these to `backend/.env` and restart the server:

| Setting | Needed for |
| --- | --- |
| `OPENAI_API_KEY` or `GROQ_API_KEY` | Follow-up questions, assessment and the report. With both, Groq is the backup. |
| `DEEPGRAM_API_KEY` | Speaking your answers, and hearing the interviewer |
| `SARVAM_API_KEY` | Optional. An Indian English interviewer voice. |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | Optional. Live voice calls; the free plan is enough. |

With LiveKit set, also run the voice agent in its own terminal:

```bash
python manage.py interview_agent
```

Without LiveKit, spoken answers go straight to the server instead, and the rest works the same.

### Checks

```bash
python manage.py test        # in backend/
npm run lint                 # in frontend/
npm run build                # in frontend/
```

## Deploy

[`deploy/docker-compose.prod.yml`](deploy/docker-compose.prod.yml) runs PostgreSQL, Redis, the backend, a daily cleanup and Caddy on one server. Put the model files in `backend/ml_models/` and create `deploy/.env` with at least:

```ini
SECRET_KEY=            # python -c "import secrets; print(secrets.token_urlsafe(64))"
ALLOWED_HOSTS=your-domain
CSRF_TRUSTED_ORIGINS=https://your-domain
CORS_ALLOWED_ORIGINS=https://your-domain
DATABASE_NAME=ovynai
DATABASE_USER=ovynai
DATABASE_PASSWORD=
```

```bash
cd deploy
docker compose -f docker-compose.prod.yml up -d --build
```

Add `--profile voice` after `docker compose` to run the voice agent as well. Caddy serves plain HTTP on port 80, so put something that handles HTTPS in front of it, such as CloudFront. Browsers only allow the camera and microphone over HTTPS.

## Privacy

- **Consent comes first.** The camera stays off until the student agrees.
- **Face enrolment stores numbers, not photos.** The enrolment pictures are discarded.
- **No audio is saved.** Exams keep only what was detected, and interviews keep only the text.
- **Exam pictures are limited.** The server keeps the latest camera picture and the frames around each flag. Only proctors can open them.
- **Flag pictures are deleted after 30 days.** The `cleanup` service in the Docker setup does this every day. Change the period with `EVIDENCE_RETENTION_DAYS`. Without Docker, schedule `python manage.py purge_evidence` yourself; add `--dry-run` to only count the pictures.
- **Interviews use outside services.** Your voice goes to Deepgram, through LiveKit if it is on. Your answers, and the job description if you add one, go to OpenAI or Groq, and the interviewer's lines go to Sarvam or Deepgram to be spoken.

## Limits

- A flag is a reason to look, not proof of cheating. Poor light, a weak camera or a noisy room can cause false flags.
- Anyone can register as a proctor. Restrict this before using it with real students.
- Some screenshot shortcuts never reach the browser, so they cannot be detected.
- Automated tests cover the interviews and the picture cleanup, not the proctoring itself.
- Exams are multiple choice, and are created in the Django admin.
