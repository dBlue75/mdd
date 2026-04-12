import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI, setUnauthorizedHandler } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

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
