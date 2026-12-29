import { Link } from "react-router-dom";
import { SPARKS } from "../logoParts";

/** Sign-up that goes straight on to the interviews. */
export function CtaLink({ children }) {
  return (
    <Link className="ld-cta" to="/register" state={{ next: "/interviews" }}>
      {children}
      <svg viewBox="300 -4 98 122" aria-hidden="true" focusable="false">
        {SPARKS.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </Link>
  );
}
