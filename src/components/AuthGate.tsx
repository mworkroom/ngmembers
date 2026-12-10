import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useAuth } from "../hooks/useAuth";
import { clearOfflineMembers } from "../lib/offlineMembers";
import { LoginScreen } from "./LoginScreen";
import { OfflineMembers } from "./OfflineMembers";

interface AuthorizedContext {
  userId: string;
  email: string | null;
  signOut: () => Promise<void>;
}

interface AuthGateProps {
  children: (context: AuthorizedContext) => ReactNode;
}

export function AuthGate(props: AuthGateProps) {
  const online = useSyncExternalStore(subscribeToConnection, () => navigator.onLine);
  return online ? <ConnectedAuthGate {...props} /> : <OfflineMembers />;
}

function ConnectedAuthGate({ children }: AuthGateProps) {
  const auth = useAuth();

  useEffect(() => {
    if (auth.status === "signed-out" || auth.status === "unauthorized") {
      clearOfflineMembers();
    }
  }, [auth.status]);

  useEffect(() => {
    if (!auth.networkError) return;
    const timer = window.setInterval(auth.retry, 30_000);
    window.addEventListener("focus", auth.retry);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", auth.retry);
    };
  }, [auth.networkError, auth.retry]);

  if (auth.networkError) return <OfflineMembers onRetry={auth.retry} />;

  if (auth.status === "authorized" && auth.role && auth.userId) {
    return <>{children({ userId: auth.userId, email: auth.email, signOut: auth.signOut })}</>;
  }

  return (
    <LoginScreen
      status={auth.status}
      email={auth.email}
      message={auth.message}
      onSignIn={auth.signInWithGoogle}
      onSignOut={auth.signOut}
      onRetry={auth.retry}
    />
  );
}

function subscribeToConnection(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}
