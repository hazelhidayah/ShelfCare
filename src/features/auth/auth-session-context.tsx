"use client";

import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { AuthUser } from "@/src/domain/models";
import { AuthenticationService } from "@/src/services/contracts";

type AuthSessionContextValue = Readonly<{
  auth: AuthenticationService;
  user: AuthUser | null;
  loading: boolean;
  configured: boolean;
}>;

const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export function AuthSessionProvider({ auth, children }: { auth: AuthenticationService; children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(auth.configured);

  useEffect(() => {
    if (!auth.configured) return;
    return auth.subscribe((nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
  }, [auth]);

  return <AuthSessionContext.Provider value={{ auth, user, loading, configured: auth.configured }}>{children}</AuthSessionContext.Provider>;
}

export function useAuthSession(): AuthSessionContextValue {
  const session = useContext(AuthSessionContext);
  if (!session) throw new Error("Auth session is unavailable outside AuthSessionProvider.");
  return session;
}
