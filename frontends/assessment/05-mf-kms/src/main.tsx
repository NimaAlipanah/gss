import React from "react";
import ReactDOM from "react-dom/client";
import { ThemeProvider } from "@integrated-systems/shared-ui";
import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/700.css";
import App from "./App";
import { KmsThemeBridge } from "./theme/KmsThemeBridge";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider storageKey="kms-theme" defaultMode="light">
      <KmsThemeBridge>
        <App />
      </KmsThemeBridge>
    </ThemeProvider>
  </React.StrictMode>
);
