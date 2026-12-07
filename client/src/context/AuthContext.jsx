import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axiosClient, { getStoredToken, setStoredToken } from '../api/axiosClient';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [preferences, setPreferences] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadCurrentUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setPreferences(null);
      setLoading(false);
      return;
    }

    try {
      const [meRes, profileRes] = await Promise.all([
        axiosClient.get('/auth/me'),
        axiosClient.get('/users/profile').catch(() => null),
      ]);
      setUser(meRes.data?.data?.user || null);
      setPreferences(profileRes?.data?.data?.preferences || null);
    } catch {
      setStoredToken('');
      setUser(null);
      setPreferences(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurrentUser();
  }, [loadCurrentUser]);

  const login = useCallback(async (email, password) => {
    const res = await axiosClient.post('/auth/login', { email, password });
    const { token, user: loggedInUser } = res.data.data;
    setStoredToken(token);
    setUser(loggedInUser);
    await loadCurrentUser();
    return loggedInUser;
  }, [loadCurrentUser]);

  const register = useCallback(async (name, email, password) => {
    const res = await axiosClient.post('/auth/register', { name, email, password });
    const { token, user: createdUser } = res.data.data;
    setStoredToken(token);
    setUser(createdUser);
    await loadCurrentUser();
    return createdUser;
  }, [loadCurrentUser]);

  const logout = useCallback(async () => {
    try {
      await axiosClient.post('/auth/logout');
    } catch {
      // Clear local session regardless of network outcome
    } finally {
      setStoredToken('');
      setUser(null);
      setPreferences(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      preferences,
      setPreferences,
      isAuthenticated: Boolean(user),
      loading,
      login,
      register,
      logout,
      refreshUser: loadCurrentUser,
    }),
    [user, preferences, loading, login, register, logout, loadCurrentUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
};