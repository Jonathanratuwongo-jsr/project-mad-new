import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { runConvexMutation, runConvexQuery } from '@/lib/convexClient';
import { clearSession, loadSession, saveSession } from '@/lib/storage';
import type { AppUser, UserRole } from '@/types';

type AuthContextValue = {
  user: AppUser | null;
  bootstrapping: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    payload: {
      name: string;
      email: string;
      password: string;
      type: UserRole;
      income: number;
      dependents: number;
      employmentStatus: string;
      address: string;
      eligibilityStatus: 'Eligible' | 'Limited Access' | 'Not Eligible';
    }
  ) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const parseUser = (value: unknown): AppUser | null => {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<AppUser>;
  if (!candidate._id || !candidate.email || !candidate.type) return null;
  return candidate as AppUser;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const session = await loadSession();
        if (session) {
          const parsed = parseUser(JSON.parse(session));
          if (mounted) setUser(parsed);
        }
      } catch {
        await clearSession();
      } finally {
        if (mounted) setBootstrapping(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const persistUser = useCallback(async (nextUser: AppUser) => {
    setUser(nextUser);
    await saveSession(JSON.stringify(nextUser));
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await runConvexQuery('users:login', { email, password });
    if (!result) {
      throw new Error('Email atau password salah.');
    }
    await persistUser(result as AppUser);
  }, [persistUser]);

  const signUp = useCallback(async (payload: {
    name: string;
    email: string;
    password: string;
    type: UserRole;
    income: number;
    dependents: number;
    employmentStatus: string;
    address: string;
    eligibilityStatus: 'Eligible' | 'Limited Access' | 'Not Eligible';
  }) => {
    const result = await runConvexMutation('users:register', payload);
    const parsed = result as { ok: boolean; message?: string; user?: AppUser };

    if (!parsed.ok || !parsed.user) {
      throw new Error(parsed.message ?? 'Registrasi gagal.');
    }

    await persistUser(parsed.user);
  }, [persistUser]);

  const signOut = useCallback(async () => {
    setUser(null);
    await clearSession();
  }, []);

  const value = useMemo(
    () => ({ user, bootstrapping, signIn, signUp, signOut }),
    [bootstrapping, signIn, signOut, signUp, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
