import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getBackend, getMode, type Mode } from '@/backend';
import { demoSecrets } from '@/backend/demo';
import type { Backend, Membership, User } from '@/backend/types';
import { importKey, open, verifyKey } from '@/lib/crypto';
import { ctx, type CoupleMeta, type Profile } from '@/lib/contexts';
import { keystore } from '@/lib/keystore';

export type Phase = 'loading' | 'welcome' | 'link' | 'locked' | 'home';

interface AppState {
  phase: Phase;
  mode: Mode;
  backend: Backend;
  user: User | null;
  membership: Membership | null;
  key: CryptoKey | null;
  profiles: Record<string, Profile>;
  meta: CoupleMeta;
  partnerId: string | null;
  error: string | null;
  refresh: () => Promise<void>;
  unlock: (raw: string) => Promise<boolean>;
  name: (userId: string | null | undefined) => string;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [backend, setBackend] = useState(() => getBackend());
  const [user, setUser] = useState<User | null>(null);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [meta, setMeta] = useState<CoupleMeta>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const decrypt = useCallback(async (m: Membership, k: CryptoKey) => {
    const p: Record<string, Profile> = {};
    for (const mem of m.members) {
      if (!mem.profile) continue;
      try {
        p[mem.user_id] = await open<Profile>(k, mem.profile, ctx.profile(m.couple.id, mem.user_id));
      } catch {
        /* perfil ilegible: se muestra genérico */
      }
    }
    setProfiles(p);
    try {
      setMeta(m.couple.meta ? await open<CoupleMeta>(k, m.couple.meta, ctx.meta(m.couple.id)) : {});
    } catch {
      setMeta({});
    }
  }, []);

  const refresh = useCallback(async () => {
    const b = getBackend();
    setBackend(b);
    setError(null);
    try {
      const u = await b.getUser();
      setUser(u);
      if (!u) {
        setMembership(null);
        setKey(null);
        return;
      }
      const m = await b.getMembership();
      setMembership(m);
      if (!m) {
        setKey(null);
        return;
      }
      let raw = await keystore.getKey(m.couple.id);
      if (!raw && b.kind === 'demo') raw = demoSecrets()?.rawKey;
      let k: CryptoKey | null = null;
      if (raw) {
        const candidate = await importKey(raw);
        if (await verifyKey(candidate, m.couple.id, m.couple.key_check)) k = candidate;
      }
      setKey(k);
      if (k) await decrypt(m, k);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [decrypt]);

  useEffect(() => {
    void refresh();
    return backend.onAuthChange(() => void refresh());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend]);

  const unlock = useCallback(
    async (raw: string) => {
      if (!membership) return false;
      const k = await importKey(raw);
      if (!(await verifyKey(k, membership.couple.id, membership.couple.key_check))) return false;
      await keystore.setKey(membership.couple.id, raw);
      setKey(k);
      await decrypt(membership, k);
      return true;
    },
    [membership, decrypt],
  );

  const partnerId = membership?.members.find((m) => m.user_id !== user?.id)?.user_id ?? null;

  const value = useMemo<AppState>(() => {
    const phase: Phase = loading ? 'loading' : !user ? 'welcome' : !membership ? 'link' : !key ? 'locked' : 'home';
    return {
      phase,
      mode: getMode(),
      backend,
      user,
      membership,
      key,
      profiles,
      meta,
      partnerId,
      error,
      refresh,
      unlock,
      name: (id) => (id && profiles[id]?.name) || (id === user?.id ? 'Tú' : 'Tu pareja'),
    };
  }, [loading, user, membership, key, backend, profiles, meta, partnerId, error, refresh, unlock]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp fuera de AppProvider');
  return v;
}
