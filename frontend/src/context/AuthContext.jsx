import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { tokenStore, setUnauthorizedHandler } from '../api/client.js';

const AuthContext = createContext(null);

export const homeFor = {
  PATIENT: '/patient',
  DOCTOR: '/doctor',
  PHARMACIST: '/pharmacy',
  ADMIN: '/admin',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    api.get('/auth/me')
      .then((res) => setUser(res.data))
      .catch(logout)
      .finally(() => setLoading(false));
  }, [logout]);

  const startSession = ({ token, user: u }) => {
    tokenStore.set(token);
    setUser(u);
    return u;
  };

  const login = async (credentials) => startSession((await api.post('/auth/login', credentials)).data);
  const register = async (form) => startSession((await api.post('/auth/register', form)).data);
  const refreshUser = async () => setUser((await api.get('/auth/me')).data);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
