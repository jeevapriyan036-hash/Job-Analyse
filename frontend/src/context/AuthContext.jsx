import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  api,
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  setAuthSession,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(Boolean(getStoredToken()));

  useEffect(() => {
    let active = true;
    async function validateSession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await api.me();
        if (active) {
          setUser(res.user);
          setAuthSession(token, res.user);
        }
      } catch {
        if (active) {
          clearAuthSession();
          setUser(null);
          setToken(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    validateSession();
    return () => {
      active = false;
    };
  }, [token]);

  const login = useCallback(async (email, password) => {
    const res = await api.login({ email, password });
    setAuthSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (fullName, email, password) => {
    const res = await api.register({ full_name: fullName, email, password });
    setAuthSession(res.token, res.user);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await api.logout();
      }
    } catch {
      // Clear local session even if token was already expired/revoked
    } finally {
      clearAuthSession();
      setToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        isAdmin: user?.role === 'admin',
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
