import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { AppStoreProvider } from "./state/AppStore";
import { VoiceOSProvider } from "./voiceos/VoiceOSProvider";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppStoreProvider>
      <VoiceOSProvider>
        <App />
      </VoiceOSProvider>
    </AppStoreProvider>
  </StrictMode>,
);
