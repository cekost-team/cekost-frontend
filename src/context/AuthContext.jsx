import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  login as loginApi,
  register as registerApi,
  getMe,
  updateProfile as updateProfileApi,
} from "../api/auth";
import { getToken, setToken, clearToken } from "../api/axios";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true); // true selama cek token saat aplikasi dibuka

  // Saat aplikasi dibuka: kalau ada token tersimpan, ambil data pengguna.
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!getToken()) {
        setLoading(false);
        return;
      }
      try {
        const me = await getMe();
        if (active) setUser(me);
      } catch {
        clearToken();
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email, password, role) => {
    const { token, user: loggedInUser } = await loginApi({ email, password, role });
    setToken(token);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    const { token, user: registeredUser } = await registerApi(payload);
    setToken(token);
    setUser(registeredUser);
    return registeredUser;
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const updatedUser = await updateProfileApi(payload);
    setUser(updatedUser);
    return updatedUser;
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
