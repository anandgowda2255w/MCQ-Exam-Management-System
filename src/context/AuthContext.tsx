import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { User, UserRole } from '../types';
import { api, setApiUser } from '../lib/api';

interface AuthContextType {
  user: User | null;
  users: User[];
  login: (identifier: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, password: string, role: UserRole) => Promise<string | null>;
  logout: () => void;
  approveUser: (userId: string) => Promise<void>;
  rejectUser: (userId: string) => Promise<void>;
  fetchUsers: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {

  // Load user from localStorage when app starts
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  });

  const [users, setUsers] = useState<User[]>([]);

  // Restore API user headers after refresh
  useEffect(() => {
    if (user) {
      setApiUser({
        id: user.id,
        name: user.name,
        role: user.role
      });
    }
  }, [user]);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await api.getUsers();
      if (res.ok) {
        const data = await res.json();
        setUsers(
          data.map((u: any) => ({
            id: u._id || u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            approved: u.approved
          }))
        );
      }
    } catch (e) {
      console.error("Failed to fetch users", e);
    }
  }, []);

  const login = useCallback(async (identifier: string, password: string): Promise<boolean> => {
    try {
      const res = await api.login(identifier, password);

      if (res.ok) {
        const data = await res.json();

        const u: User = {
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role,
          approved: true
        };

        setUser(u);

        // Save user in localStorage
        localStorage.setItem("user", JSON.stringify(u));

        setApiUser({
          id: u.id,
          name: u.name,
          role: u.role
        });

        // IMPORTANT FIX: Trainers also fetch users
        if (u.role === "admin" || u.role === "trainer") {
          fetchUsers();
        }

        return true;
      }

      return false;
    } catch (e) {
      console.error("Login error", e);
      return false;
    }
  }, [fetchUsers]);

  const register = useCallback(
    async (name: string, email: string, password: string, role: UserRole): Promise<string | null> => {
      try {
        const res = await api.register(name, email, password, role);
        const data = await res.json();

        if (!res.ok) return data.error || "Registration failed";

        return null;
      } catch (e) {
        return "Server unavailable";
      }
    },
    []
  );

  const logout = useCallback(() => {
    setUser(null);

    // Remove user from localStorage
    localStorage.removeItem("user");

    setApiUser(null);
    setUsers([]);
  }, []);

  const approveUser = useCallback(async (userId: string) => {
    await api.approveUser(userId);
    setUsers(prev =>
      prev.map(u =>
        u.id === userId ? { ...u, approved: true } : u
      )
    );
  }, []);

  const rejectUser = useCallback(async (userId: string) => {
    await api.deleteUser(userId);
    setUsers(prev => prev.filter(u => u.id !== userId));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        users,
        login,
        register,
        logout,
        approveUser,
        rejectUser,
        fetchUsers
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};