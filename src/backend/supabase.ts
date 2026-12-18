import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Backend, CoupleRow, Membership, User } from './types';

/** Slug de la Edge Function de push (el panel de Supabase a veces asigna uno propio). */
const PUSH_FN = import.meta.env.VITE_PUSH_FUNCTION || 'push';

const toUser = (u: { id: string; email?: string } | null | undefined): User | null => (u ? { id: u.id, email: u.email ?? '' } : null);

function fail(error: { message: string } | null) {
  if (!error) return;
  const msg = error.message;
  if (/Invalid login credentials/i.test(msg)) throw new Error('Correo o contraseña incorrectos');
  if (/Email not confirmed/i.test(msg)) throw new Error('Confirma tu correo antes de entrar (revisa tu bandeja)');
  if (/User already registered/i.test(msg)) throw new Error('Ese correo ya tiene cuenta: inicia sesión');
  if (/Password should be/i.test(msg)) throw new Error('La contraseña debe tener al menos 6 caracteres');
  throw new Error(msg);
}

export function supabaseBackend(url: string, anonKey: string): Backend {
  const sb: SupabaseClient = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'nosotros-auth' },
  });
  let uid: string | null = null;
  const channels = new Map<string, ReturnType<SupabaseClient['channel']>>();

  return {
    kind: 'supabase',
    async getUser() {
      const { data } = await sb.auth.getSession();
      uid = data.session?.user.id ?? null;
      return toUser(data.session?.user);
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_e, session) => {
        uid = session?.user.id ?? null;
        cb(toUser(session?.user));
      });
      return () => data.subscription.unsubscribe();
    },
    async signUp(email, password) {
      const redirect = location.href.split('#')[0];
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirect } });
      fail(error);
      return { needsConfirmation: !data.session };
    },
    async signIn(email, password) {
      fail((await sb.auth.signInWithPassword({ email, password })).error);
    },
    async signOut() {
      await sb.auth.signOut();
    },

    async getMembership(): Promise<Membership | null> {
      const { data: couples, error } = await sb.from('couples').select('id, started_on, invite_hash, wrapped_key, key_check, meta');
      fail(error);
      const c = couples?.[0];
      if (!c) return null;
      const { data: members, error: e2 } = await sb.from('members').select('user_id, joined_at, profile').order('joined_at');
      fail(e2);
      const couple: CoupleRow = {
        id: c.id,
        started_on: c.started_on,
        invite_pending: (members?.length ?? 0) < 2,
        wrapped_key: c.wrapped_key,
        key_check: c.key_check,
        meta: c.meta,
      };
      return { couple, members: members ?? [] };
    },
    async createCouple(i) {
      fail((await sb.rpc('create_couple', { p_id: i.id, p_invite_hash: i.inviteHash, p_wrapped: i.wrapped, p_check: i.check, p_meta: i.meta, p_profile: i.profile })).error);
    },
    async joinCouple(id, token, profile) {
      fail((await sb.rpc('join_couple', { p_id: id, p_token: token, p_profile: profile })).error);
    },
    async renewInvite(hash) {
      fail((await sb.rpc('renew_invite', { p_invite_hash: hash })).error);
    },
    async updateMeta(meta) {
      const { data } = await sb.from('couples').select('id');
      fail((await sb.from('couples').update({ meta }).eq('id', data?.[0]?.id ?? '')).error);
    },
    async updateProfile(profile) {
      fail((await sb.from('members').update({ profile }).eq('user_id', uid ?? '')).error);
    },
    async leaveCouple() {
      fail((await sb.rpc('leave_couple')).error);
    },

    async listAnswers() {
      const { data, error } = await sb.from('answers').select('user_id, day, question_id, body, created_at').order('day', { ascending: false }).limit(1000);
      fail(error);
      return data ?? [];
    },
    async partnerAnswered(day) {
      const { data, error } = await sb.rpc('partner_answered', { p_day: day });
      fail(error);
      return Boolean(data);
    },
    async bothAnsweredDays() {
      const { data, error } = await sb.rpc('both_answered_days');
      fail(error);
      return ((data ?? []) as (string | { both_answered_days: string })[]).map((r) => (typeof r === 'string' ? r : r.both_answered_days));
    },
    async submitAnswer(coupleId, day, questionId, body) {
      const { error } = await sb.from('answers').insert({ couple_id: coupleId, user_id: uid, day, question_id: questionId, body });
      if (error?.code === '23505') throw new Error('Ya respondiste la pregunta de hoy');
      fail(error);
    },

    async listPlays(kind) {
      const { data, error } = await sb.from('game_plays').select('user_id, round, body, created_at').eq('kind', kind).order('round', { ascending: false });
      fail(error);
      return data ?? [];
    },
    async gameRounds(kind) {
      const { data, error } = await sb.rpc('game_rounds', { p_kind: kind });
      fail(error);
      return data ?? [];
    },
    async submitPlay(coupleId, kind, round, body) {
      const { error } = await sb.from('game_plays').insert({ couple_id: coupleId, user_id: uid, kind, round, body });
      if (error?.code === '23505') throw new Error('Ya jugaste esta ronda');
      fail(error);
    },
    async listSwipes(deck) {
      const { data, error } = await sb.from('swipes').select('user_id, tag, liked, created_at').eq('deck', deck);
      fail(error);
      return data ?? [];
    },
    async swipe(coupleId, deck, tag, liked) {
      const { error } = await sb.from('swipes').insert({ couple_id: coupleId, user_id: uid, deck, tag, liked });
      if (error?.code === '23505') return; // ya estaba deslizada
      fail(error);
    },
    async resetSwipes(deck) {
      fail((await sb.from('swipes').delete().eq('deck', deck).eq('user_id', uid ?? '')).error);
    },

    async listMemories() {
      const { data, error } = await sb.from('memories').select('id, author, body, photo, created_at, updated_at');
      fail(error);
      return data ?? [];
    },
    async saveMemory(coupleId, id, body, photo, isNew) {
      if (isNew) fail((await sb.from('memories').insert({ id, couple_id: coupleId, author: uid, body, photo })).error);
      else fail((await sb.from('memories').update({ body, photo, updated_at: new Date().toISOString() }).eq('id', id)).error);
    },
    async deleteMemory(id) {
      fail((await sb.from('memories').delete().eq('id', id)).error);
    },
    async uploadPhoto(coupleId, photoId, bytes) {
      const path = `${coupleId}/${photoId}`;
      const { error } = await sb.storage.from('fotos').upload(path, new Blob([bytes], { type: 'application/octet-stream' }), { contentType: 'application/octet-stream', upsert: false });
      fail(error);
      return path;
    },
    async downloadPhoto(path) {
      const { data, error } = await sb.storage.from('fotos').download(path);
      fail(error);
      return new Uint8Array(await data!.arrayBuffer());
    },
    async deletePhotos(paths) {
      if (paths.length) await sb.storage.from('fotos').remove(paths);
    },

    pushAvailable: true,
    async pushPublicKey() {
      const { data, error } = await sb.functions.invoke(PUSH_FN, { body: { tipo: 'llave' } });
      if (error || !data?.llave) throw new Error('El servidor de notificaciones no está instalado todavía');
      return data.llave as string;
    },
    async savePushSubscription(s, daily) {
      fail((await sb.rpc('save_push_subscription', { p_endpoint: s.endpoint, p_p256dh: s.p256dh, p_auth: s.auth, p_daily: daily })).error);
    },
    async getPushSubscription(endpoint) {
      const { data } = await sb.from('push_subscriptions').select('daily').eq('endpoint', endpoint).maybeSingle();
      return data ?? null;
    },
    async deletePushSubscription(endpoint) {
      await sb.from('push_subscriptions').delete().eq('endpoint', endpoint);
    },
    async pushTest() {
      const { data, error } = await sb.functions.invoke(PUSH_FN, { body: { tipo: 'prueba' } });
      if (error) throw new Error('No se pudo enviar la prueba');
      return (data?.enviadas as number) ?? 0;
    },

    subscribe(coupleId, onEvent) {
      const ch = sb.channel(`nosotros:${coupleId}`, { config: { broadcast: { self: false } } });
      ch.on('broadcast', { event: '*' }, (msg) => onEvent(msg.event, (msg.payload as { from?: string })?.from ?? '')).subscribe();
      channels.set(coupleId, ch);
      return () => {
        channels.delete(coupleId);
        void sb.removeChannel(ch);
      };
    },
    async notify(coupleId, event) {
      const ch = channels.get(coupleId);
      if (ch) await ch.send({ type: 'broadcast', event, payload: { from: uid } });
      // además, notificación push al teléfono de la pareja (si la tiene activada)
      const push = event.startsWith('match') ? 'match' : event;
      if (['respondio', 'jugo', 'match', 'recuerdo', 'recordatorio'].includes(push)) {
        void sb.functions.invoke(PUSH_FN, { body: { tipo: 'evento', evento: push } }).catch(() => {});
      }
    },
  };
}
