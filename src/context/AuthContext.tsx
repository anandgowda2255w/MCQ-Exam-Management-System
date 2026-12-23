import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { User } from '../types';
import { api, loadSession, saveSession, setSessionExpiredHandler, RegisterInput } from '../lib/api';

// login, register, approveUser and rejectUser throw an ApiError when they fail
interface AuthContextType {
  user: User | null;
  users: User[];
  login: (identifier: string, password: string) => Promise<void>;
  register: (data: RegisterInput) => Promise<{ approved: boolean }>;
  logout: () => void;
  approveUser: (userId: string) => Promise<void>;
  rejectUser: (userId: string) => Promise<void>;
  fetchUsers: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => loadSession()?.user ?? null);
  const [users, setUsers] = useState<User[]>([]);

  const logout = useCallback(() => {
    saveSession(null);
    setUser(null);
    setUsers([]);
  }, []);

  useEffect(() => setSessionExpiredHandler(logout), [logout]);

  const login = useCallback(async (identifier: string, password: string) => {
    const session = await api.login(identifier, password);
    saveSession(session);
    setUser(session.user);
  }, []);

  const register = useCallback(async (data: RegisterInput) => {
    return api.register(data);
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const data = await api.getUsers();
      setUsers(data.map(({ _id, ...u }) => ({ ...u, id: _id })));
    } catch (e) {
      console.error('Failed to fetch users', e);
    }
  }, []);

  const approveUser = useCallback(async (userId: string) => {
    await api.approveUser(userId);
    setUsers(prev => prev.map(u => (u.id === userId ? { ...u, approved: true } : u)));
  }, []);

  const rejectUser = useCallback(async (userId: string) => {
    await api.deleteUser(userId);
    setUsers(prev => prev.filter(u => u.id !== userId));
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, users, login, register, logout, approveUser, rejectUser, fetchUsers }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
