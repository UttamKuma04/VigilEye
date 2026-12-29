/** Radix has no microphone, so this matches its 15px grid and stroke weight. */
export default function MicIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 15 15" fill="none" stroke="currentColor" aria-hidden="true">
      <rect x="5.5" y="1.5" width="4" height="7" rx="2" />
      <path d="M3.5 6.5v.5a4 4 0 0 0 8 0v-.5M7.5 11v2.5M5.5 13.5h4" strokeLinecap="round" />
    </svg>
  );
}
