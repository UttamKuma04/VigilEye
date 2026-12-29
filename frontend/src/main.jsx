import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

// Order matters: Radix's reset and component styles first, then the
// self-hosted faces they reference, then our design layer on top.
import "@radix-ui/themes/styles.css";
import "@fontsource-variable/gabarito";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./theme/palette.css";
import "./theme/tokens.css";
import "./theme/character.css";
import "./theme/interviews.css";

import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import AppTheme from "./theme/AppTheme.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AppTheme>
        <AuthProvider>
          <App />
        </AuthProvider>
      </AppTheme>
    </BrowserRouter>
  </StrictMode>
);
