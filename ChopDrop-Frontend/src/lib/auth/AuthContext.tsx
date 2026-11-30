import type { ReactElement, ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getCurrentUser,
  logout as logoutRequest,
  refreshAuthSession,
} from "../api/auth";
import type {
  AuthenticatedUser,
  AuthSessionResult,
  MeResult,
} from "../../types/auth";

type AuthStatus = "checking" | "authenticated" | "anonymous";

type AuthContextValue = {
  accessToken: string | null;
  isAuthenticated: boolean;
  me: MeResult | null;
  profileComplete: boolean;
  refreshCurrentUser: () => Promise<MeResult | null>;
  refreshSession: () => Promise<AuthSessionResult | null>;
  session: AuthSessionResult | null;
  signIn: (session: AuthSessionResult) => void;
  signOut: () => Promise<void>;
  status: AuthStatus;
  user: AuthenticatedUser | null;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  const [status, setStatus] = useState<AuthStatus>("checking");
  const [session, setSession] = useState<AuthSessionResult | null>(null);
  const [me, setMe] = useState<MeResult | null>(null);

  const clearAuthState = useCallback(() => {
    setSession(null);
    setMe(null);
    setStatus("anonymous");
  }, []);

  const signIn = useCallback(
    (nextSession: AuthSessionResult | null) => {
      if (!nextSession || !nextSession.accessToken || !nextSession.user) {
        clearAuthState();
        return;
      }

      setSession(nextSession);
      setMe({
        user: nextSession.user,
        profileComplete: nextSession.profileComplete,
      });
      setStatus("authenticated");
    },
    [clearAuthState],
  );

  const refreshSession =
    useCallback(async (): Promise<AuthSessionResult | null> => {
      try {
        const nextSession = await refreshAuthSession();

        if (!nextSession || !nextSession.accessToken || !nextSession.user) {
          clearAuthState();
          return null;
        }

        signIn(nextSession);
        return nextSession;
      } catch {
        clearAuthState();
        return null;
      }
    }, [clearAuthState, signIn]);

  useEffect(() => {
    let isMounted = true;

    async function restoreSession(): Promise<void> {
      try {
        const restoredSession = await refreshAuthSession();

        if (isMounted) {
          signIn(restoredSession);
        }
      } catch {
        if (isMounted) {
          clearAuthState();
        }
      }
    }

    void restoreSession();

    return () => {
      isMounted = false;
    };
  }, [clearAuthState, signIn]);

  const refreshCurrentUser = useCallback(async (): Promise<MeResult | null> => {
    if (!session) {
      return null;
    }

    const currentUser = await getCurrentUser(session.accessToken);

    setMe(currentUser);
    setSession((currentSession) =>
      currentSession
        ? {
            ...currentSession,
            profileComplete: currentUser.profileComplete,
            user: currentUser.user,
          }
        : currentSession,
    );

    return currentUser;
  }, [session]);

  const signOut = useCallback(async (): Promise<void> => {
    clearAuthState();

    try {
      await logoutRequest();
    } catch {
      // The app must remain unauthenticated even if the server rejects the logout.
    }
  }, [clearAuthState]);

  const value = useMemo<AuthContextValue>(() => {
    const user = me?.user ?? session?.user ?? null;
    const profileComplete =
      me?.profileComplete ?? session?.profileComplete ?? false;

    return {
      accessToken: session?.accessToken ?? null,
      isAuthenticated: status === "authenticated",
      me,
      profileComplete,
      refreshCurrentUser,
      refreshSession,
      session,
      signIn,
      signOut,
      status,
      user,
    };
  }, [
    me,
    refreshCurrentUser,
    refreshSession,
    session,
    signIn,
    signOut,
    status,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
