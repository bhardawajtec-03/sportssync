import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearAuthTokens,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUnauthorizedHandler,
  registerUser,
  setAuthTokens,
} from '../api/client';

const AuthContext = createContext(null);
const SESSION_KEY = 'sportsync_session';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const clearSession = useCallback(() => {
    clearAuthTokens();
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearSession();
    });

    const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    if (!raw) {
      setInitializing(false);
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      if (parsed?.token) {
        setAuthTokens(parsed.token, parsed.refreshToken);
        getCurrentUser().then((res) => {
          if (res.success && res.data) {
            setUser(res.data);
          } else {
            clearSession();
          }
          setInitializing(false);
        });
      } else {
        setInitializing(false);
      }
    } catch {
      clearSession();
      setInitializing(false);
    }
  }, [clearSession]);

  const persistSession = useCallback((token, refreshToken, userData, remember = false) => {
    setAuthTokens(token, refreshToken);
    const payload = JSON.stringify({ token, refreshToken });
    if (remember) {
      localStorage.setItem(SESSION_KEY, payload);
    } else {
      sessionStorage.setItem(SESSION_KEY, payload);
    }
    setUser(userData);
  }, []);

  const login = useCallback(async (credentials, remember = false) => {
    const res = await loginUser(credentials);
    if (res.success && res.data) {
      persistSession(res.data.token, res.data.refreshToken, res.data.user, remember);
    }
    return res;
  }, [persistSession]);

  const register = useCallback(async (payload) => {
    const res = await registerUser(payload);
    if (res.success && res.data) {
      persistSession(res.data.token, res.data.refreshToken, res.data.user, false);
    }
    return res;
  }, [persistSession]);

  const logout = useCallback(async () => {
    await logoutUser().catch(() => {});
    clearSession();
  }, [clearSession]);

  const updateUserLocal = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        initializing,
        login,
        register,
        logout,
        updateUserLocal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
