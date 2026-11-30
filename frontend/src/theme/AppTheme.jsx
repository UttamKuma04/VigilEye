import { Theme } from "@radix-ui/themes";
import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * VigilEye runs two deliberately different environments out of one
 * design system:
 *
 *   student pages — light, calm, generous margins. Sitting a monitored
 *     exam is stressful enough on its own; a dark surveillance-looking
 *     console would add to that for no benefit, and the exam itself is
 *     long-form reading, which light handles better.
 *
 *   proctor pages — a dark operations console. A proctor scans many
 *     live feeds, risk scores and colour-coded flags at once, and dark
 *     panels push those signals forward instead of competing with a
 *     bright field.
 *
 * Both share one accent, one gray and one type ramp, so the product
 * reads as a single system rather than two bolted-together apps.
 */
const DARK_ROUTES = ["/proctor"];

export default function AppTheme({ children }) {
  const { pathname } = useLocation();
  const appearance = DARK_ROUTES.some((prefix) => pathname.startsWith(prefix))
    ? "dark"
    : "light";

  useEffect(() => {
    // Keeps native scrollbars, form controls and the overscroll area
    // behind the app in step with the panel we just rendered — without
    // this, a dark console sits on a white canvas when you bounce-scroll.
    document.documentElement.style.colorScheme = appearance;
  }, [appearance]);

  return (
    <Theme
      appearance={appearance}
      accentColor="indigo"
      grayColor="slate"
      radius="medium"
      scaling="100%"
      // Solid panels in the console: translucency over dense tables
      // costs legibility. The student side can afford the depth.
      panelBackground={appearance === "dark" ? "solid" : "translucent"}
    >
      {children}
    </Theme>
  );
}
