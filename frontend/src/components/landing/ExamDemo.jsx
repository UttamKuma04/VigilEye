import { useState } from "react";

/** The real weights and thresholds, from backend/proctoring/scoring.py. */
const SIGNALS = [
  { id: "phone", action: "Pick up a phone", flag: "Phone visible", weight: 30 },
  { id: "away", action: "Look away", flag: "Looking away from the screen", weight: 15 },
  { id: "person", action: "Let someone in", flag: "More than one person", weight: 40 },
  { id: "tab", action: "Open another tab", flag: "Switched to another tab", weight: 15 },
];
const PHONE_AND_AWAY = 15;

const levelFor = (score) => (score >= 60 ? "High" : score >= 30 ? "Medium" : "Normal");

export default function ExamDemo() {
  const [on, setOn] = useState({ phone: true });
  const [decisions, setDecisions] = useState({});

  const flags = SIGNALS.filter((s) => on[s.id]);
  const both = on.phone && on.away;
  const score = Math.min(100, flags.reduce((sum, s) => sum + s.weight, both ? PHONE_AND_AWAY : 0));
  const level = levelFor(score);

  function toggle(id) {
    setOn((prev) => ({ ...prev, [id]: !prev[id] }));
    setDecisions((prev) => ({ ...prev, [id]: undefined }));
  }

  return (
    <section id="exams" className="ld-exams">
      <div className="ld-wrap">
        <div className="ld-exams-head">
          <h2>For real exams, it keeps watch and a person decides.</h2>
          <p>
            During an exam OvynAI follows the camera, microphone and browser, and adds up anything
            unusual. It never calls anyone a cheat. A proctor looks at the frames and confirms or
            dismisses each flag. Try being the difficult student:
          </p>
        </div>

        <div className="ld-exam-grid">
          <div className="ld-exam-scene">
            <Webcam on={on} />
            <div className="ld-switches" role="group" aria-label="What the student is doing">
              {SIGNALS.map((s) => (
                <button key={s.id} type="button" aria-pressed={Boolean(on[s.id])} onClick={() => toggle(s.id)}>
                  {s.action}
                </button>
              ))}
            </div>
          </div>

          <div className="ld-proctor" data-level={level}>
            <p className="ld-proctor-title">What the proctor sees</p>
            <p className="ld-proctor-score" aria-live="polite">
              <b>{score}</b> {level}
            </p>
            <div className="ld-meter" aria-hidden="true">
              <i style={{ scale: `${score / 100} 1` }} />
              <span style={{ left: "30%" }}>30</span>
              <span style={{ left: "60%" }}>60</span>
            </div>
            <ul>
              {flags.length === 0 && <li className="ld-quiet">Nothing to look at. Just someone taking an exam.</li>}
              {flags.map((s) => (
                <li key={s.id}>
                  <span>
                    {s.flag} <b>+{s.weight}</b>
                  </span>
                  <span className="ld-decide">
                    {["Confirm", "Dismiss"].map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        aria-pressed={decisions[s.id] === choice}
                        aria-label={`${choice}: ${s.flag}`}
                        onClick={() => setDecisions((prev) => ({ ...prev, [s.id]: choice }))}
                      >
                        {choice}
                      </button>
                    ))}
                  </span>
                </li>
              ))}
              {both && (
                <li className="ld-both">
                  <span>
                    Phone and looking away together <b>+{PHONE_AND_AWAY}</b>
                  </span>
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function Webcam({ on }) {
  return (
    <svg
      className="ld-webcam"
      viewBox="0 0 640 450"
      role="img"
      aria-label="Drawing of a student at a laptop, seen through the webcam"
      data-phone={Boolean(on.phone)}
      data-away={Boolean(on.away)}
      data-person={Boolean(on.person)}
      data-tab={Boolean(on.tab)}
    >
      <defs>
        <clipPath id="ld-cam">
          <rect x="0" y="52" width="640" height="398" />
        </clipPath>
      </defs>

      {/* browser tabs */}
      <rect width="640" height="52" fill="#14234f" />
      <g className="ld-tab" data-exam>
        <path d="M18 52V24q0-10 10-10h130q10 0 10 10v28Z" />
        <text x="36" y="39">
          Your exam
        </text>
      </g>
      <g className="ld-tab" data-other>
        <path d="M176 52V24q0-10 10-10h150q10 0 10 10v28Z" />
        <text x="194" y="39">
          Search results
        </text>
      </g>

      <g clipPath="url(#ld-cam)">
        {/* room */}
        <rect y="52" width="640" height="398" fill="#cddafa" />
        <path d="M46 96h132v150H46Z" fill="#fff" />
        <path d="M46 96h132v150H46ZM112 96v150M46 170h132" fill="none" stroke="#9db4ee" strokeWidth="7" />
        <path d="M452 176h188v11H452Z" fill="#9db4ee" />
        <path d="M470 122h17v54h-17ZM506 114h16v62h-16Z" fill="#244bb8" />
        <path d="M489 130h15v46h-15ZM590 128h17v48h-17Z" fill="#f49a52" />
        <path d="M526 136l15-4 12 41-15 4Z" fill="#fff" />

        {/* the visitor */}
        <g className="ld-visitor">
          <path d="M438 450c2-86 34-128 92-128 60 0 98 44 104 128Z" fill="#f49a52" />
          <path d="M508 300h44v36q-22 18-44 0Z" fill="#8d5a3c" />
          <path d="M482 246c0-36 20-58 49-58s48 22 48 58c0 40-20 68-48 68s-49-28-49-68Z" fill="#a66c49" />
          <path d="M478 250c-8-52 18-80 55-79 37 0 60 30 49 80-6-22-14-34-26-40-22 10-50 10-66 4-6 8-10 20-12 35Z" fill="#14234f" />
          <path d="M508 250v8M542 250v8" stroke="#14234f" strokeWidth="8" strokeLinecap="round" />
          <path d="M513 284q12 10 24 0" fill="none" stroke="#14234f" strokeWidth="5" strokeLinecap="round" />
        </g>

        {/* the student */}
        <path d="M150 450c4-82 52-122 144-122s142 40 148 122Z" fill="#244bb8" />
        <path d="M262 334q32 34 66 0l10 8q-42 48-86 0Z" fill="#1b3a94" />
        <path d="M266 296h58v44q-29 26-58 0Z" fill="#c98a63" />
        <g className="ld-head">
          <path d="M224 226c0-54 28-86 71-86s71 32 71 86c0 58-30 98-71 98s-71-40-71-98Z" fill="#dfa27a" />
          <path d="M226 236c-14 2-18 14-13 27 4 11 12 15 21 12ZM364 236c14 2 18 14 13 27-4 11-12 15-21 12Z" fill="#dfa27a" />
          <path d="M218 238c-14-70 20-116 80-115 58 0 90 44 74 116-6-24-12-38-22-49-10 5-24 6-38 2 4 4 6 6 10 9-32 4-62-3-82-18-10 14-18 32-22 55Z" fill="#2b1d1a" />
          <g className="ld-features">
            <path d="M246 214q14-9 27-2M317 212q14-7 27 2" fill="none" stroke="#2b1d1a" strokeWidth="6" strokeLinecap="round" />
            <ellipse cx="261" cy="238" rx="13" ry="11" fill="#fff" />
            <ellipse cx="330" cy="238" rx="13" ry="11" fill="#fff" />
            <g className="ld-pupils">
              <circle cx="261" cy="239" r="7" fill="#2b1d1a" />
              <circle cx="330" cy="239" r="7" fill="#2b1d1a" />
            </g>
            <path className="ld-ring" data-for="away" pathLength="1" d="M300 192c-46-5-76 14-76 44 0 29 32 42 78 40 42-2 70-17 68-44-2-26-38-39-84-34" />
            <path d="M296 244c-2 12-8 20-4 24 3 2 8 2 11 0" fill="none" stroke="#b87650" strokeWidth="5" strokeLinecap="round" />
            <path d="M276 292q20 11 40-1" fill="none" stroke="#8b4a35" strokeWidth="6" strokeLinecap="round" />
          </g>
        </g>

        {/* phone, held up beside the shoulder */}
        <g className="ld-phone">
          <path d="M118 500c-10-44 0-92 22-124l44 18c-10 34-10 70 6 106Z" fill="#1b3a94" />
          <path d="M106 282q0-11 11-11h52q11 0 11 11v98q0 11-11 11h-52q-11 0-11-11Z" fill="#14234f" />
          <path d="M115 286h56v86h-56Z" fill="#fff" />
          <path d="M124 300h38M124 314h26M124 328h34" stroke="#9db4ee" strokeWidth="6" strokeLinecap="round" />
          <path d="M126 398c-14-10-22-26-24-46-1-9 9-11 12-3l8 18c14-4 44-5 60-1 14 3 14 26 4 42-14 12-44 12-60-10Z" fill="#dfa27a" />
          <path d="M150 372h34M152 386h30" stroke="#c98a63" strokeWidth="4" strokeLinecap="round" />
        </g>

        {/* what gets noticed, ringed by hand */}
        <path className="ld-ring" data-for="phone" pathLength="1" d="M146 256c-40-4-62 32-60 80 2 52 24 84 62 82 38-1 58-36 55-84-3-44-22-76-66-74" />
        <path className="ld-ring" data-for="person" pathLength="1" d="M540 154c-52-6-84 34-82 88 2 56 32 92 76 90 48-2 74-42 70-94-4-48-34-84-82-80" />
      </g>
    </svg>
  );
}
