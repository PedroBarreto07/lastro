import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, apiSession, refreshSession } from '../lib/api';
import { safeStorage } from '../lib/storage';
import type { AuthResponse, User } from '../lib/types';

/** Chave antiga: o token ficava no sessionStorage. Removida na carga (migração). */
const LEGACY_KEY = 'lastro.session';

interface AuthValue {
  user: User | null;
  isAuthenticated: boolean;
  /** false enquanto a sessão (cookie HttpOnly) está sendo restaurada na carga da página */
  ready: boolean;
  login(email: string, password: string): Promise<void>;
  register(name: string, email: string, password: string): Promise<void>;
  logout(): Promise<void>;
  logoutAll(): Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const apply = useCallback((res: AuthResponse | null) => {
    apiSession.setToken(res?.accessToken ?? null);
    setUser(res?.user ?? null);
  }, []);

  /** Limpa o estado local (sem chamar a API) — usado quando o servidor já recusou a sessão. */
  const drop = useCallback(() => {
    apply(null);
    queryClient.clear();
  }, [apply, queryClient]);

  // Restaura a sessão pelo cookie de refresh (o access token nunca é persistido).
  useEffect(() => {
    safeStorage.set('session', LEGACY_KEY, null);
    let alive = true;
    void refreshSession().then((res) => {
      if (!alive) return;
      apply(res);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [apply]);

  useEffect(() => {
    apiSession.setOnUnauthorized(drop);
    apiSession.setOnRefreshed((res) => setUser(res.user));
    return () => {
      apiSession.setOnUnauthorized(null);
      apiSession.setOnRefreshed(null);
    };
  }, [drop]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* mesmo offline, a sessão local é descartada */
    }
    drop();
  }, [drop]);

  const logoutAll = useCallback(async () => {
    try {
      await api.logoutAll();
    } finally {
      drop();
    }
  }, [drop]);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      isAuthenticated: !!user,
      ready,
      login: async (email, password) => apply(await api.login({ email, password })),
      register: async (name, email, password) => apply(await api.register({ name, email, password })),
      logout,
      logoutAll,
    }),
    [user, ready, apply, logout, logoutAll],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}
