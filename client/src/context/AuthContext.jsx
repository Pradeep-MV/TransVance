import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('transvance_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('transvance_token')));

  const clearSession = useCallback(() => {
    localStorage.removeItem('transvance_token');
    localStorage.removeItem('transvance_user');
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('transvance_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const res = await authApi.me();
      const freshUser = res?.data?.user || null;
      setUser(freshUser);
      if (freshUser) {
        localStorage.setItem('transvance_user', JSON.stringify(freshUser));
      }
    } catch {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    const handleUnauthorized = () => clearSession();
    window.addEventListener('transvance:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('transvance:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = async (credentials) => {
    const res = await authApi.login(credentials);
    const { token, user: loggedUser } = res.data;
    localStorage.setItem('transvance_token', token);
    localStorage.setItem('transvance_user', JSON.stringify(loggedUser));
    setUser(loggedUser);
    return loggedUser;
  };

  const logout = async () => {
    try {
      if (localStorage.getItem('transvance_token')) {
        await authApi.logout();
      }
    } catch {
      // Proceed with local logout even if token already expired
    } finally {
      clearSession();
    }
  };

  const updateStoredUser = (nextUser, nextToken) => {
    if (nextToken) {
      localStorage.setItem('transvance_token', nextToken);
    }
    if (nextUser) {
      localStorage.setItem('transvance_user', JSON.stringify(nextUser));
      setUser(nextUser);
    }
  };

  const hasRole = (...roles) => Boolean(user && roles.includes(user.role));

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        logout,
        refreshProfile,
        updateStoredUser,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
