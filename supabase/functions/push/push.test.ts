import { describe, expect, it, vi } from 'vitest';
import { createHandler, type Deps, type Sub } from './index';

function fakeDeps(over: Partial<Deps> = {}) {
  let config: { public_key: string; private_key: string } | null = null;
  const sent: { sub: Sub; payload: string }[] = [];
  const deleted: string[] = [];
  const deps: Deps = {
    getConfig: async () => config,
    saveConfig: async (v) => void (config ??= v),
    generateKeys: vi.fn(() => ({ public_key: 'PUB', private_key: 'PRIV' })),
    userFromToken: async (t) => (t === 'token-ana' ? 'ana' : null),
    partnerSubs: async (u) => (u === 'ana' ? [{ endpoint: 'https://push/beto', p256dh: 'p', auth: 'a' }, { endpoint: 'https://push/vencida', p256dh: 'p', auth: 'a' }] : []),
    ownSubs: async () => [{ endpoint: 'https://push/ana', p256dh: 'p', auth: 'a' }],
    dailyTargets: async () => [{ endpoint: 'https://push/beto', p256dh: 'p', auth: 'a' }],
    deleteSub: async (e) => void deleted.push(e),
    send: async (sub, payload) => {
      if (sub.endpoint.includes('vencida')) throw Object.assign(new Error('gone'), { statusCode: 410 });
      sent.push({ sub, payload });
      return { statusCode: 201 };
    },
    ...over,
  };
  return { deps, sent, deleted };
}

const post = (body: unknown, token?: string) =>
  new Request('https://x/functions/v1/push', { method: 'POST', body: JSON.stringify(body), headers: token ? { Authorization: `Bearer ${token}` } : {} });

describe('función push', () => {
  it('genera la llave VAPID una sola vez', async () => {
    const { deps } = fakeDeps();
    const h = createHandler(deps);
    expect(await (await h(post({ tipo: 'llave' }))).json()).toEqual({ llave: 'PUB' });
    await h(post({ tipo: 'llave' }));
    expect(deps.generateKeys).toHaveBeenCalledTimes(1);
  });

  it('avisa a la pareja y limpia suscripciones vencidas', async () => {
    const { deps, sent, deleted } = fakeDeps();
    const r = await createHandler(deps)(post({ tipo: 'evento', evento: 'respondio' }, 'token-ana'));
    expect(await r.json()).toEqual({ enviadas: 1 });
    expect(sent[0].sub.endpoint).toBe('https://push/beto');
    expect(JSON.parse(sent[0].payload).evento).toBe('respondio');
    expect(deleted).toEqual(['https://push/vencida']);
  });

  it('exige sesión y evento válido', async () => {
    const { deps, sent } = fakeDeps();
    const h = createHandler(deps);
    expect((await h(post({ tipo: 'evento', evento: 'respondio' }))).status).toBe(401);
    expect((await h(post({ tipo: 'evento', evento: 'respondio' }, 'falso'))).status).toBe(401);
    expect((await h(post({ tipo: 'evento', evento: 'hackeo' }, 'token-ana'))).status).toBe(400);
    expect((await h(new Request('https://x', { method: 'GET' }))).status).toBe(405);
    expect(sent).toHaveLength(0);
  });

  it('prueba a uno mismo y recordatorio diario', async () => {
    const { deps, sent } = fakeDeps();
    const h = createHandler(deps);
    await h(post({ tipo: 'prueba' }, 'token-ana'));
    expect(sent.map((s) => s.sub.endpoint)).toEqual(['https://push/ana']);
    expect(await (await h(post({ tipo: 'diario' }))).json()).toEqual({ enviadas: 1 });
  });

  it('responde CORS', async () => {
    const { deps } = fakeDeps();
    const r = await createHandler(deps)(new Request('https://x', { method: 'OPTIONS' }));
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });
});
