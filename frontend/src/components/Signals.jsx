const five = [0, 1, 2, 3, 4];

/** Sound bars: a person is talking or being listened to. */
export function Bars({ still = false }) {
  return (
    <span className="bars" data-still={still} aria-hidden="true">
      {five.map((i) => (
        <i key={i} />
      ))}
    </span>
  );
}

/** Bouncing dots: something is being thought about. */
export function Dots() {
  return (
    <span className="dots" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
