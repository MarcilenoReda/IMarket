import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SessionUser } from '@shared/types';
import type { LoginInput, RegisterInput } from '@shared/schemas/auth';
import { onUnauthorized } from '@/lib/api';
import { qk } from '@/lib/queryClient';
import { authService } from '@/services/auth';

interface AuthContextValue {
  user: SessionUser | null;
  isLoading: boolean;
  isSeller: boolean;
  isAdmin: boolean;
  login: (input: LoginInput) => Promise<SessionUser>;
  register: (input: RegisterInput) => Promise<SessionUser>;
  logout: () => Promise<void>;
  setUser: (user: SessionUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: qk.me, queryFn: authService.me, staleTime: 5 * 60_000 });

  // Any 401 from the API means the session expired — drop user-scoped caches.
  useEffect(
    () =>
      onUnauthorized(() => {
        if (qc.getQueryData(qk.me)) {
          qc.setQueryData(qk.me, null);
          qc.removeQueries({
            predicate: (q) =>
              q.queryKey[0] !== 'auth' &&
              q.queryKey[0] !== 'products' &&
              q.queryKey[0] !== 'categories',
          });
        }
      }),
    [qc],
  );

  const onAuthed = (user: SessionUser) => {
    qc.setQueryData(qk.me, user);
    // Personalised data (favorites, recommendations, cart) must refetch.
    void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
  };

  const loginMut = useMutation({ mutationFn: authService.login, onSuccess: onAuthed });
  const registerMut = useMutation({ mutationFn: authService.register, onSuccess: onAuthed });

  const value = useMemo<AuthContextValue>(() => {
    const user = me.data ?? null;
    return {
      user,
      isLoading: me.isLoading,
      isSeller: Boolean(user?.sellerProfile) && (user?.role === 'SELLER' || user?.role === 'ADMIN'),
      isAdmin: user?.role === 'ADMIN',
      login: (input) => loginMut.mutateAsync(input),
      register: (input) => registerMut.mutateAsync(input),
      logout: async () => {
        await authService.logout().catch(() => undefined);
        qc.setQueryData(qk.me, null);
        qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
      },
      setUser: (u) => qc.setQueryData(qk.me, u),
    };
  }, [me.data, me.isLoading, loginMut, registerMut, qc]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
