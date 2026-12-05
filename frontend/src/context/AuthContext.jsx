import { createContext, useContext, useState, useEffect } from "react";
import { api } from "../api";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const token = localStorage.getItem("crm_token");
    if (token) {
      api.getMe().then(setUser).catch(() => localStorage.removeItem("crm_token")).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);
  const login = async (email, password, accountType) => {
    const { token, user: user2 } = await api.login(email, password, accountType);
    localStorage.setItem("crm_token", token);
    setUser(user2);
  };
  const register = async (data) => {
    const { token, user: user2 } = await api.register(data);
    localStorage.setItem("crm_token", token);
    setUser(user2);
  };
  const logout = () => {
    localStorage.removeItem("crm_token");
    setUser(null);
  };
  return <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>;
}
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
