import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { AuthGate } from "./components/AuthGate";
import "./styles.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const workerUrl = new URL("offline-worker.js", document.baseURI);
  void navigator.serviceWorker.register(workerUrl).catch((error: unknown) => {
    console.warn("Could not prepare the offline app screen.", error);
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AuthGate>
      {({ userId, email, signOut }) => <App key={userId} userId={userId} email={email} onSignOut={signOut} />}
    </AuthGate>
  </StrictMode>
);
