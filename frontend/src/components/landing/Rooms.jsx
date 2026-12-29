import { useRef, useState } from "react";
import { useInView } from "./hooks";

const ROOMS = [
  {
    id: "theory",
    name: "Talk it",
    kind: "Theory",
    text: "Answer in your own words. If you miss something, you get up to two follow-up questions that point at the gap without giving the answer away.",
    Scene: TheoryScene,
  },
  {
    id: "coding",
    name: "Code it",
    kind: "Coding",
    text: "Write in a proper editor and run your Python right there in the browser. Keep talking while you type, then send both together.",
    Scene: CodingScene,
  },
  {
    id: "design",
    name: "Draw it",
    kind: "System design",
    text: "Put services, queues and databases on a whiteboard and connect them. Then explain why, and defend it.",
    Scene: DesignScene,
  },
];

export default function Rooms() {
  const [active, setActive] = useState(0);
  const [ref, inView] = useInView({ once: true });
  const tabs = useRef([]);
  const { id, Scene } = ROOMS[active];

  function onKeyDown(e) {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (active + step + ROOMS.length) % ROOMS.length;
    setActive(next);
    tabs.current[next].focus();
  }

  return (
    <section id="interviews" className="ld-rooms">
      <div className="ld-wrap">
        <h2>Interviews come in three kinds.</h2>
      </div>
      <div className="ld-wrap ld-rooms-grid" ref={ref}>
        <div role="tablist" aria-label="Kinds of interview" aria-orientation="vertical" onKeyDown={onKeyDown}>
          {ROOMS.map((room, i) => (
            <button
              key={room.id}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${room.id}`}
              aria-selected={i === active}
              aria-controls="room-scene"
              tabIndex={i === active ? 0 : -1}
              className="ld-room"
              onClick={() => setActive(i)}
            >
              <span className="ld-room-name">{room.name}</span>
              <span className="ld-room-more">
                <span>
                  <strong>{room.kind}.</strong> {room.text}
                </span>
              </span>
            </button>
          ))}
        </div>
        <div id="room-scene" role="tabpanel" aria-labelledby={`tab-${id}`} className="ld-stage">
          {inView && <Scene key={id} />}
        </div>
      </div>
    </section>
  );
}

const at = (seconds) => ({ "--at": `${seconds}s` });

function TheoryScene() {
  return (
    <div className="ld-chat">
      <p className="ld-pop" style={at(0.1)}>
        What is the N+1 problem?
      </p>
      <p className="ld-pop" data-mine style={at(1.1)}>
        You load a list, then run one more query for every row in it.
      </p>
      <p className="ld-pop" style={at(2.4)}>
        <em>Follow-up</em>
        Right. How would you spot it in a Django app?
      </p>
      <p className="ld-pop" data-mine style={at(3.6)}>
        Count the queries on the page. Then fix it with select_related or prefetch_related.
      </p>
    </div>
  );
}

const CODE = [
  [["k", "def "], ["f", "two_sum"], ["", "(nums, target):"]],
  [["", "    seen = {}"]],
  [["k", "    for "], ["", "i, n "], ["k", "in "], ["f", "enumerate"], ["", "(nums):"]],
  [["k", "        if "], ["", "target - n "], ["k", "in "], ["", "seen:"]],
  [["k", "            return "], ["", "[seen[target - n], i]"]],
  [["", "        seen[n] = i"]],
  [["", " "]],
  [["f", "print"], ["", "(two_sum([2, 7, 11, 15], 9))"]],
];

function CodingScene() {
  return (
    <div className="ld-editor">
      <pre>
        {CODE.map((line, i) => (
          <code key={i} className="ld-type" style={at(0.15 + i * 0.32)}>
            {line.map(([kind, text], j) => (
              <span key={j} data-kind={kind || undefined}>
                {text}
              </span>
            ))}
          </code>
        ))}
      </pre>
      <div className="ld-output">
        <span>Output</span>
        <b className="ld-pop" style={at(3.2)}>
          [0, 1]
        </b>
      </div>
    </div>
  );
}

const BOXES = [
  ["Browser", 20, 190, 0.1],
  ["Django API", 215, 190, 0.5],
  ["Redis", 440, 60, 1.1],
  ["PostgreSQL", 440, 190, 1.5],
  ["Worker", 440, 320, 2.3],
  ["Queue", 215, 320, 1.9],
];
const LINES = [
  ["M150 217H215", 0.4],
  ["M345 205C400 205 385 87 440 87", 1],
  ["M345 217H440", 1.4],
  ["M280 244V320", 1.8],
  ["M345 347H440", 2.2],
];

function DesignScene() {
  return (
    <svg className="ld-board" viewBox="14 52 562 330" role="img" aria-label="A whiteboard design: a browser talks to a Django API, which uses Redis, PostgreSQL and a queue with a worker.">
      {LINES.map(([d, t]) => (
        <path key={d} className="ld-draw" d={d} pathLength="1" style={at(t)} />
      ))}
      {LINES.map(([d, t], i) => (
        <circle key={d} className="ld-packet" r="6" style={{ offsetPath: `path("${d}")`, "--at": `${2.8 + i * 0.25 + t * 0.1}s` }} />
      ))}
      {BOXES.map(([label, x, y, t]) => (
        <g key={label} className="ld-pop" style={at(t)}>
          <rect x={x} y={y} width="130" height="54" rx="12" />
          <text x={x + 65} y={y + 34}>
            {label}
          </text>
        </g>
      ))}
    </svg>
  );
}
