import { Theme } from "@radix-ui/themes";
import { useEffect } from "react";

/**
 * One appearance for the whole product.
 *
 * The console ran dark originally on the reasoning that a proctor watches
 * many live feeds at once and dark panels push colour-coded signals forward.
 * That argument belongs to a 24/7 operations room; a proctor here works in a
 * normally lit room, watching a handful of sessions, reading a table. Against
 * that, splitting the appearance by route bought nothing and cost the thing
 * that matters more — looking like one product rather than two.
 *
 * Blocking overlays still render dark locally (see OverlayShell): a modal
 * moment should drop the lights on everything except the instruction.
 */
export default function AppTheme({ children }) {
  useEffect(() => {
    // Keeps native scrollbars, form controls and the overscroll area in step
    // with the panels we render.
    document.documentElement.style.colorScheme = "light";
  }, []);

  return (
    <Theme
      appearance="light"
      accentColor="indigo"
      grayColor="slate"
      radius="medium"
      scaling="100%"
      panelBackground="solid"
    >
      {children}
    </Theme>
  );
}
