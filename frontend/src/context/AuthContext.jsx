import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { authAPI, setUnauthorizedHandler } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);
  const lastActivity = useRef(Date.now());

  // Idle timeout: the server session lasts 30 minutes. While the user is active
  // we silently extend it; once they stop, it lapses and the next call logs out.
  useEffect(() => {
    if (!user) return undefined;
    const mark = () => { lastActivity.current = Date.now(); };
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach(e => window.addEventListener(e, mark, { passive: true }));

    const REFRESH_EVERY_MS = 5 * 60 * 1000;
    const ACTIVE_WITHIN_MS = 10 * 60 * 1000;
    const timer = setInterval(() => {
      if (Date.now() - lastActivity.current > ACTIVE_WITHIN_MS) return; // idle: let it lapse
      authAPI.refresh().catch((err) => {
        if (err.response?.status === 401) setUser(null); // session over or account deactivated
      });
    }, REFRESH_EVERY_MS);

    return () => {
      events.forEach(e => window.removeEventListener(e, mark));
      clearInterval(timer);
    };
  }, [user]);

  // On mount, verify session by calling /me — cookie is sent automatically
  useEffect(() => {
    authAPI.me()
      .then(res => setUser(res.data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));

    // Register session-expiry handler — clears user so ProtectedRoute redirects via React Router
    setUnauthorizedHandler(() => setUser(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  async function login(email, password) {
    const res = await authAPI.login(email, password);
    // Token is in the httpOnly cookie set by the server — not in the response body
    setUser(res.data.user);
    return res.data.user;
  }

  function logout() {
    authAPI.logout().catch(() => {});
    setUser(null);
  }

  const isAdmin   = user?.role === 'admin';
  const isManager = user?.role === 'manager' || isAdmin;

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, isAdmin, isManager }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
