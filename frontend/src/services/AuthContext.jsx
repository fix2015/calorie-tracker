import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { auth, users, setTokens, clearTokens, setAuthErrorHandler } from './api';
import { markOnboardingPending } from './onboarding';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Only show the loading state when there is a stored session to restore
  const [loading, setLoading] = useState(() => !!localStorage.getItem('accessToken'));

  const logout = useCallback(() => {
    auth.logout().catch(() => {});
    clearTokens();
    setUser(null);
  }, []);

  useEffect(() => {
    setAuthErrorHandler(logout);
    const token = localStorage.getItem('accessToken');
    if (token) {
      // Only an HTTP auth failure ends the session; offline (no cached profile) keeps the tokens
      auth.me().then(setUser).catch((err) => { if (err.status === 401 || err.status === 404) clearTokens(); }).finally(() => setLoading(false));
    }
  }, [logout]);

  const login = async (email, password) => {
    const res = await auth.login({ email, password });
    setTokens(res.accessToken, res.refreshToken);
    const full = await auth.me();
    setUser(full);
    return full;
  };

  // Sign in with Apple / Google: `credential` comes from signInWithProvider(); same session as password login
  const socialLogin = async (credential) => {
    const res = await auth.social(credential);
    setTokens(res.accessToken, res.refreshToken);
    const full = await auth.me();
    setUser(full);
    return { user: full, isNewUser: res.isNewUser };
  };

  // The emailed link proves who it is, so a new password also signs in (replacing any session here)
  const resetPassword = async (token, password) => {
    const res = await auth.resetPassword({ token, password });
    clearTokens();
    setTokens(res.accessToken, res.refreshToken);
    setUser(await auth.me());
  };

  const register = async (data) => {
    const res = await auth.register(data);
    setTokens(res.accessToken, res.refreshToken);
    const full = await auth.me();
    // Flag before setUser: PublicRoute redirects into the app as soon as the user is set
    markOnboardingPending(full.id);
    setUser(full);
    return full;
  };

  const refreshUser = async () => {
    const u = await auth.me();
    setUser(u);
  };

  const deleteAccount = async () => {
    await users.deleteAccount();
    clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, socialLogin, register, resetPassword, logout, deleteAccount, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- hook lives next to its provider
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
