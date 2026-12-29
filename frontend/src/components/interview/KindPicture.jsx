/** A small drawing of each kind of interview. It plays when it is chosen. */
export default function KindPicture({ kind }) {
  return (
    <svg className="kp" viewBox="0 0 160 84" aria-hidden="true" focusable="false">
      {PICTURES[kind]}
    </svg>
  );
}

const at = (n) => ({ "--n": n });

const PICTURES = {
  THEORY: (
    <>
      <path className="kp-a kp-pop" style={at(0)} d="M8 14Q8 4 19 4h62q11 0 11 10v14q0 10-11 10H26L12 48l1-11q-5-2-5-9Z" />
      <path className="kp-b kp-pop" style={at(2)} d="M152 46q0-10-11-10H86q-11 0-11 10v14q0 10 11 10h48l14 10-1-11q5-2 5-9Z" />
      <path className="kp-line" d="M22 16h54M22 27h34" />
      <path className="kp-line" data-on="b" d="M89 48h48M89 59h30" />
    </>
  ),
  CODING: (
    <>
      <rect className="kp-ink" x="8" y="4" width="144" height="76" rx="12" />
      <path className="kp-type" pathLength="1" style={at(0)} d="M24 23h40" data-on="orange" />
      <path className="kp-type" pathLength="1" style={at(1)} d="M38 37h62" />
      <path className="kp-type" pathLength="1" style={at(2)} d="M38 51h44" />
      <path className="kp-type" pathLength="1" style={at(3)} d="M24 65h74" />
    </>
  ),
  SYSTEM_DESIGN: (
    <>
      <path className="kp-link" pathLength="1" d="M54 42h26M106 32l14-10M106 52l14 10" />
      <rect className="kp-b kp-pop" style={at(0)} x="8" y="28" width="46" height="28" rx="9" />
      <rect className="kp-a kp-pop" style={at(1)} x="68" y="24" width="40" height="36" rx="9" />
      <rect className="kp-c kp-pop" style={at(2)} x="116" y="6" width="38" height="26" rx="9" />
      <rect className="kp-c kp-pop" style={at(3)} x="116" y="52" width="38" height="26" rx="9" />
    </>
  ),
};
