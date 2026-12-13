import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getCurrentUser,
  loginGuestDemo,
  loginUser,
  registerUser,
  setUnauthorizedHandler,
  TOKEN_STORAGE_KEY,
  updateUserProfile,
} from '../api/quizApi.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setIsAuthLoading(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const refreshUser = useCallback(async () => {
    const stored = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!stored) {
      setIsAuthLoading(false);
      return null;
    }
    try {
      const data = await getCurrentUser();
      setUser(data.user);
      return data.user;
    } catch {
      logout();
      return null;
    } finally {
      setIsAuthLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (token && !user) {
      refreshUser();
    } else {
      setIsAuthLoading(false);
    }
  }, [token, user, refreshUser]);

  function applySession(data) {
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
  }

  async function login(credentials) {
    const data = await loginUser(credentials);
    applySession(data);
    return data.user;
  }

  async function register(payload) {
    const data = await registerUser(payload);
    applySession(data);
    return data.user;
  }

  async function loginAsGuest() {
    const data = await loginGuestDemo();
    applySession(data);
    return data.user;
  }

  async function updateProfile(payload) {
    const data = await updateUserProfile(payload);
    setUser(data.user);
    return data.user;
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isAuthLoading,
        login,
        register,
        loginAsGuest,
        updateProfile,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
