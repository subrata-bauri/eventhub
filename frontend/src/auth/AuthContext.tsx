import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren
} from "react";
import { ApiError, apiRequest } from "../api/client";
import { AuthContext, type AuthSession, type AuthUser } from "./context";

type LoginResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: AuthUser;
};

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<AuthSession | null>(null);

  const logout = useCallback(() => setSession(null), []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await apiRequest<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });

    if (
      typeof response.accessToken !== "string" ||
      response.tokenType !== "Bearer" ||
      !Number.isFinite(response.expiresIn) ||
      response.expiresIn <= 0 ||
      !response.user ||
      typeof response.user.id !== "string" ||
      typeof response.user.email !== "string" ||
      (response.user.role !== "USER" && response.user.role !== "ADMIN")
    ) {
      throw new ApiError("The server returned an invalid login response.", 502);
    }

    setSession({
      accessToken: response.accessToken,
      user: response.user,
      expiresAt: Date.now() + response.expiresIn * 1000
    });
  }, []);

  const request = useCallback(
    async <T,>(path: string, init?: RequestInit) => {
      if (!session) {
        throw new ApiError("Please sign in to continue.", 401);
      }

      try {
        return await apiRequest<T>(path, init, session.accessToken);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          logout();
        }
        throw error;
      }
    },
    [logout, session]
  );

  useEffect(() => {
    if (!session) {
      return;
    }

    const timeout = window.setTimeout(
      logout,
      Math.max(0, session.expiresAt - Date.now())
    );
    return () => window.clearTimeout(timeout);
  }, [logout, session]);

  const value = useMemo(
    () => ({ session, login, logout, request }),
    [session, login, logout, request]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
