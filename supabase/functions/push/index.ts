// Función "push" de Supabase (Edge Function, Deno).
// - {tipo:"llave"}  → devuelve la llave pública VAPID (la genera y guarda la primera vez).
// - {tipo:"evento", evento} con sesión → avisa a la pareja de quien llama.
// - {tipo:"diario"} → recordatorio diario (lo llama pg_cron). Es inofensivo llamarlo de más:
//   la base de datos solo entrega cada suscripción una vez al día.
// Las notificaciones no llevan contenido personal: solo el tipo de evento. El texto lo arma el
// teléfono que la recibe (con el nombre de la pareja que tiene guardado localmente).

import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

export const EVENTS = ['respondio', 'jugo', 'match', 'recuerdo', 'recordatorio'] as const;
export type PushEvent = (typeof EVENTS)[number] | 'diario' | 'prueba';

export interface Sub {
  endpoint: string;
  p256dh: string;
  auth: string;
}
export interface Vapid {
  public_key: string;
  private_key: string;
}

export interface Deps {
  getConfig(): Promise<Vapid | null>;
  saveConfig(v: Vapid): Promise<void>;
  generateKeys(): Vapid;
  userFromToken(token: string): Promise<string | null>;
  partnerSubs(userId: string): Promise<Sub[]>;
  ownSubs(userId: string): Promise<Sub[]>;
  dailyTargets(): Promise<Sub[]>;
  deleteSub(endpoint: string): Promise<void>;
  send(sub: Sub, payload: string, vapid: Vapid): Promise<{ statusCode: number }>;
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function vapidKeys(deps: Deps) {
  let v = await deps.getConfig();
  if (!v) {
    await deps.saveConfig(deps.generateKeys());
    v = await deps.getConfig(); // si dos llamadas compiten, gana la que se guardó primero
  }
  return v!;
}

async function sendAll(deps: Deps, subs: Sub[], evento: PushEvent) {
  if (!subs.length) return { enviadas: 0 };
  const v = await vapidKeys(deps);
  const payload = JSON.stringify({ evento, t: Date.now() });
  let enviadas = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await deps.send(s, payload, v);
        enviadas++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await deps.deleteSub(s.endpoint); // suscripción vencida
      }
    }),
  );
  return { enviadas };
}

export function createHandler(deps: Deps) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method !== 'POST') return json({ error: 'Usa POST' }, 405);
    let body: { tipo?: string; evento?: string };
    try {
      body = await req.json();
    } catch {
      return json({ error: 'JSON inválido' }, 400);
    }
    try {
      if (body.tipo === 'llave') return json({ llave: (await vapidKeys(deps)).public_key });
      if (body.tipo === 'diario') return json(await sendAll(deps, await deps.dailyTargets(), 'diario'));
      if (body.tipo === 'evento' || body.tipo === 'prueba') {
        const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
        const user = token ? await deps.userFromToken(token) : null;
        if (!user) return json({ error: 'Sesión inválida' }, 401);
        if (body.tipo === 'prueba') return json(await sendAll(deps, await deps.ownSubs(user), 'prueba'));
        if (!EVENTS.includes(body.evento as (typeof EVENTS)[number])) return json({ error: 'Evento desconocido' }, 400);
        return json(await sendAll(deps, await deps.partnerSubs(user), body.evento as PushEvent));
      }
      return json({ error: 'Tipo desconocido' }, 400);
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : String(e) }, 500);
    }
  };
}

// ── Arranque en Supabase (Deno) ───────────────────────────────────────────
// deno-lint-ignore no-explicit-any
const Deno_ = (globalThis as any).Deno;
if (Deno_) {
  const SUBJECT = 'https://defcarlosasnp.github.io/nosotros/';
  const url = Deno_.env.get('SUPABASE_URL');
  const sb = createClient(url, Deno_.env.get('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const must = <T,>(r: { data: T; error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  const deps: Deps = {
    getConfig: async () => must(await sb.from('push_config').select('public_key, private_key').maybeSingle()),
    saveConfig: async (v) => {
      await sb.from('push_config').upsert({ id: 1, ...v }, { onConflict: 'id', ignoreDuplicates: true });
    },
    generateKeys: () => {
      const k = webpush.generateVAPIDKeys();
      return { public_key: k.publicKey, private_key: k.privateKey };
    },
    userFromToken: async (token) => (await sb.auth.getUser(token)).data.user?.id ?? null,
    partnerSubs: async (id) => must(await sb.rpc('partner_subscriptions', { p_user: id })) ?? [],
    ownSubs: async (id) => must(await sb.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', id)) ?? [],
    dailyTargets: async () => must(await sb.rpc('take_daily_targets')) ?? [],
    deleteSub: async (endpoint) => {
      await sb.from('push_subscriptions').delete().eq('endpoint', endpoint);
    },
    send: (s, payload, v) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
        vapidDetails: { subject: SUBJECT, publicKey: v.public_key, privateKey: v.private_key },
        TTL: 60 * 60 * 12,
      }),
  };
  Deno_.serve(createHandler(deps));
}
