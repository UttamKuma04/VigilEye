import logo from "../assets/ovynai-logo.svg";

/** The icon alone, for tight spaces. The browser tab uses the same file. */
export function LogoMark({ size = 32 }) {
  return (
    <img
      src="/favicon.svg"
      width={size}
      height={size}
      alt="OvynAI"
      style={{ display: "block", flex: "none" }}
    />
  );
}

/** The full logo. The name is part of the artwork, so no text goes beside it. */
export default function Logo({ height = 34 }) {
  return (
    <img
      src={logo}
      width={Math.round((height * 535) / 159)}
      height={height}
      alt="OvynAI"
      style={{ display: "block", flex: "none" }}
    />
  );
}
