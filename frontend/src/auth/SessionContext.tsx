import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiRequest, clearAccessToken, getAccessToken, jsonBody, requireData, setAccessToken } from "../lib/api";
import type { AuthProfile, User } from "../types";

interface LoginResponse {
  token: string;
  tokenType: string;
  expiresIn: string;
  user: User;
}

interface SessionContextValue {
  user: User | null;
  targetDashboard: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [targetDashboard, setTargetDashboard] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    clearAccessToken();
    setUser(null);
    setTargetDashboard(null);
    setLoading(false);
  }, []);

  const loadProfile = useCallback(async () => {
    const response = await apiRequest<AuthProfile>("/auth/me");
    const profile = requireData(response);
    setUser(profile.user);
    setTargetDashboard(profile.targetDashboard);
    return profile;
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setTargetDashboard(null);
      setLoading(false);
    };
    window.addEventListener("sita:unauthorized", handleUnauthorized);

    if (!getAccessToken()) {
      setLoading(false);
      return () => window.removeEventListener("sita:unauthorized", handleUnauthorized);
    }

    void loadProfile()
      .catch(() => clearSession())
      .finally(() => setLoading(false));

    return () => window.removeEventListener("sita:unauthorized", handleUnauthorized);
  }, [clearSession, loadProfile]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    const response = await apiRequest<LoginResponse>("/auth/login", {
      method: "POST",
      body: jsonBody({ identifier: identifier.trim(), password }),
    });
    const login = requireData(response);
    if (!login.token || login.tokenType.toLowerCase() !== "bearer") {
      throw new Error("Server tidak mengembalikan token Bearer yang valid.");
    }

    setAccessToken(login.token);
    try {
      const profile = await loadProfile();
      return profile.targetDashboard;
    } catch (error) {
      clearSession();
      throw error;
    }
  }, [clearSession, loadProfile]);

  const signOut = useCallback(async () => {
    try {
      await apiRequest<never>("/auth/logout", { method: "POST" });
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, targetDashboard, loading, signIn, signOut }),
    [user, targetDashboard, loading, signIn, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession harus digunakan di dalam SessionProvider.");
  return context;
}
