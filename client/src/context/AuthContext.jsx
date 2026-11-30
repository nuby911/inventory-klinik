import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { api, AUTH_STORAGE_KEY, AUTH_UNAUTHORIZED_EVENT } from '../services/api';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      const saved = sessionStorage.getItem(AUTH_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const login = useCallback(async ({ email, password, role }) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.login({ email, password, role });
      if (res && res.data) {
        if (role && res.data.role !== role.toLowerCase()) {
          throw new Error(`Akses ditolak: Akun '${res.data.name}' adalah ${res.data.role.toUpperCase()}, bukan ${role.toUpperCase()}.`);
        }
        setCurrentUser(res.data);
        sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(res.data));
        return { success: true, user: res.data };
      } else {
        throw new Error('Gagal login: Format data tidak valid');
      }
    } catch (err) {
      setError(err.message || 'Login gagal');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setCurrentUser(null);
    try {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {}
    window.history.replaceState(null, '', '/login');
  }, []);

  useEffect(() => {
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, logout);
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, logout);
  }, [logout]);

  const contextValue = useMemo(() => ({
    currentUser,
    login,
    logout,
    loading,
    error,
    setError
  }), [currentUser, loading, error, login, logout, setError]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}
