import { Flex, Text } from "@radix-ui/themes";

/**
 * A shield carrying an eye: the product watches, and it protects the
 * integrity of the exam. Drawn in Radix accent steps rather than fixed
 * hex, so the mark stays correct on the light student pages and the dark
 * proctor console without a second asset.
 */
export function LogoMark({ size = 26 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block", flex: "none" }}
    >
      <path
        fill="var(--accent-9)"
        d="M16 2.5 27.5 6.8v8.7c0 6.8-4.7 12-11.5 14C9.2 27.5 4.5 22.3 4.5 15.5V6.8Z"
      />
      <path
        fill="var(--accent-contrast)"
        d="M16 11.2c-3.4 0-6.1 2.2-7.1 3.6a1 1 0 0 0 0 1.2c1 1.4 3.7 3.6 7.1 3.6s6.1-2.2 7.1-3.6a1 1 0 0 0 0-1.2c-1-1.4-3.7-3.6-7.1-3.6Z"
      />
      <circle fill="var(--accent-9)" cx="16" cy="15.4" r="2.5" />
    </svg>
  );
}

export default function Logo({ size = 26, showWordmark = true }) {
  return (
    <Flex align="center" gap="2">
      <LogoMark size={size} />
      {showWordmark && (
        <Text
          size={size > 28 ? "5" : "3"}
          weight="bold"
          style={{ letterSpacing: "-0.02em", lineHeight: 1 }}
        >
          Vigil
          <Text as="span" color="indigo">
            Eye
          </Text>
        </Text>
      )}
    </Flex>
  );
}
