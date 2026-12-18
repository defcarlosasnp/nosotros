import { useCallback, useEffect, useState } from 'react';
import { open, openBytes } from '@/lib/crypto';
import { ctx } from '@/lib/contexts';
import type { Memory, MemoryBody } from '@/lib/memories';
import type { Backend } from '@/backend/types';
import { useApp } from './app';

/** Recuerdos descifrados + el aniversario (desde Ajustes) como fecha anual. */
export function useMemories() {
  const { backend, membership, key, meta, listen } = useApp();
  const [items, setItems] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const coupleId = membership?.couple.id;

  const reload = useCallback(async () => {
    if (!key || !coupleId) return;
    try {
      const rows = await backend.listMemories();
      const out: Memory[] = [];
      for (const r of rows) {
        try {
          const b = await open<MemoryBody>(key, r.body, ctx.memory(coupleId, r.id));
          out.push({ ...b, id: r.id, author: r.author, photo: r.photo, createdAt: r.created_at });
        } catch {
          /* ilegible */
        }
      }
      if (meta.since) out.push({ id: 'aniversario', kind: 'fecha', title: 'Aniversario', date: meta.since, yearly: true, emoji: '💞', author: null, photo: null, createdAt: '', virtual: true });
      setItems(out);
    } finally {
      setLoading(false);
    }
  }, [backend, key, coupleId, meta.since]);

  useEffect(() => {
    void reload();
    return listen((e) => e === 'recuerdo' && void reload());
  }, [reload, listen]);

  return { items, loading, reload };
}

// Fotos descifradas en memoria (URL de objeto), compartidas entre pantallas.
const photoCache = new Map<string, Promise<string>>();

export function photoUrl(backend: Backend, key: CryptoKey, coupleId: string, path: string) {
  let p = photoCache.get(path);
  if (!p) {
    p = backend
      .downloadPhoto(path)
      .then((bytes) => openBytes(key, bytes, ctx.photo(coupleId, path.split('/').pop()!)))
      .then((plain) => URL.createObjectURL(new Blob([plain], { type: 'image/jpeg' })));
    p.catch(() => photoCache.delete(path));
    photoCache.set(path, p);
  }
  return p;
}

export function usePhoto(path: string | null) {
  const { backend, key, membership } = useApp();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!path || !key || !membership) return;
    let alive = true;
    photoUrl(backend, key, membership.couple.id, path)
      .then((u) => alive && setUrl(u))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [backend, key, membership, path]);
  return { url, failed };
}
