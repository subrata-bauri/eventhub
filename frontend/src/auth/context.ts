import { createContext } from "react";

export type AuthUser = {
  id: string;
  email: string;
  role: "USER" | "ADMIN";
};

export type AuthSession = {
  accessToken: string;
  user: AuthUser;
  expiresAt: number;
};

export type AuthContextValue = {
  session: AuthSession | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  request: <T>(path: string, init?: RequestInit) => Promise<T>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
