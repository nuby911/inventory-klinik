import React, { createContext, useState, useMemo, useCallback, useEffect } from 'react';
import { api } from '../services/api';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      // Clear legacy localStorage so stale sessions do not bypass login on initial entry
      localStorage.removeItem('almedika_user');
      const saved = sessionStorage.getItem('almedika_user');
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
        // Enforce role consistency
        if (role && res.data.role !== role.toLowerCase()) {
          throw new Error(`Akses ditolak: Akun '${res.data.name}' adalah ${res.data.role.toUpperCase()}, bukan ${role.toUpperCase()}.`);
        }
        setCurrentUser(res.data);
        sessionStorage.setItem('almedika_user', JSON.stringify(res.data));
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
      sessionStorage.removeItem('almedika_user');
      localStorage.removeItem('almedika_user');
    } catch {}
    window.history.replaceState(null, '', '/login');
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener('almedika:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('almedika:unauthorized', handleUnauthorized);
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
