/** A slightly uneven edge between colours, like the outline of the logo. */
export default function Edge({ flip = false }) {
  return (
    <svg
      className="edge"
      data-flip={flip}
      viewBox="0 0 1440 40"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0 40V17c62-7 118-3 181-6 74-4 131 9 204 7 88-2 150-14 238-11 71 2 124 13 196 11 83-2 139-12 221-9 76 3 128 12 203 9 72-3 124-11 197-5V40Z" />
    </svg>
  );
}
