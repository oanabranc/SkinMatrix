import { createContext, useContext, useEffect, useState } from "react";
import { api, setAuthToken } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("skinmatrix:token") || "");
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // când se schimbă token-ul, îl atașăm la axios
  useEffect(() => {
    setAuthToken(token || "");
  }, [token]);

  // la refresh: dacă există token, încercăm să luăm user-ul
  useEffect(() => {
    async function bootstrap() {
      try {
        if (!token) {
          setUser(null);
          return;
        }
        const res = await api.get("/auth/me");
        setUser(res.data);
      } catch {
        // token invalid/expirat
        localStorage.removeItem("skinmatrix:token");
        setToken("");
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    bootstrap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(email, password) {
    const res = await api.post("/auth/login", { email, password });
    const t = res.data.token;
    localStorage.setItem("skinmatrix:token", t);
    setToken(t);
    setAuthToken(t);
    const me = await api.get("/auth/me");
    setUser(me.data);
  }

  async function register(payload) {
    const res = await api.post("/auth/register", payload);
    const t = res.data.token;
    localStorage.setItem("skinmatrix:token", t);
    setToken(t);
    setAuthToken(t);
    const me = await api.get("/auth/me");
    setUser(me.data);
  }

  function logout() {
    localStorage.removeItem("skinmatrix:token");
    setToken("");
    setAuthToken("");
    setUser(null);
  }

  const value = { token, user, loading, isAuthed: !!user, login, register, logout };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
