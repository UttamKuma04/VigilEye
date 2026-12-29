import { Theme } from "@radix-ui/themes";
import { useEffect } from "react";

/**
 * One light appearance for every page. The colours behind "indigo", "slate"
 * and "red" are ours: see palette.css.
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
      radius="large"
      scaling="110%"
      panelBackground="solid"
    >
      {children}
    </Theme>
  );
}
