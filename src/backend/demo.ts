// Modo demo: todo vive en este navegador y "Alex" (la pareja simulada) responde solo.
// Sirve para mostrar la app en el portafolio sin crear cuenta. Usa el mismo cifrado que la real.
import { blindTag, exportKey, generateCoupleKey, generateRecoveryCode, importKey, keyCheck, open, seal, tagKey, wrapWithCode } from '@/lib/crypto';
import { DECKS, tagText } from '@/lib/decks';
import { roundQuestions, type QuizPlay } from '@/lib/quiz';
import { ctx } from '@/lib/contexts';
import { addDaysLocal, localDay } from '@/lib/dates';
import { dailyQuestion, type Category } from '@/lib/questions';
import type { AnswerRow, Backend, CoupleRow, DeckKind, GameKind, MemberRow, MemoryRow, PlayRow, User } from './types';
import type { MemoryBody } from '@/lib/memories';
import { del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';

const KEY = 'nosotros-demo';
export const DEMO_USER: User = { id: 'demo-tu', email: 'demo@nosotros.app' };
const PARTNER = 'demo-alex';

interface DemoState {
  couple: CoupleRow;
  members: MemberRow[];
  answers: AnswerRow[];
  plays?: (PlayRow & { kind: GameKind })[];
  memories?: MemoryRow[];
  swipes?: { user_id: string; deck: DeckKind; tag: string; liked: boolean; created_at: string }[];
  rawKey: string;
  code: string;
}

const PARTNER_ANSWERS: Record<Category, string[]> = {
  divertida: [
    'Cuando bailaste solo en la cocina pensando que nadie te veía 😂',
    'Algo con "Pasión de Gavilanes" pero con nosotros discutiendo por el control remoto.',
    'Un gato que duerme 14 horas y después reclama que no le alcanza el día.',
  ],
  recuerdos: [
    'Esa tarde en la playa cuando se nos voló el quitasol y lo perseguimos media hora.',
    'Cuando me esperaste con once lista después de mi peor día de pega.',
    'Nuestra primera salida: hablamos tanto que nos cerraron el local.',
  ],
  profunda: [
    'Que siempre me escuchas, aunque esté hablando puras tonteras.',
    'Que me preguntes cómo estoy de verdad, no por cumplir.',
    'Me ayudaste a ser más paciente conmigo mismo.',
  ],
  futuro: [
    'Una casa con patio, un perro y una parrilla para los domingos.',
    'Japón, sí o sí. Y después el sur de Chile en auto.',
    'Aprender a cocinar juntos algo más que tallarines.',
  ],
  gustos: [
    'Pastel de choclo, sin discusión.',
    'Un sábado sin alarma, desayuno largo y una serie.',
    'Cualquier película mala de los 2000 contigo.',
  ],
  hipotetica: [
    'Pagar deudas, un viaje largo y abrir una cafetería con juegos de mesa.',
    'Teletransportarnos a Valparaíso a comer empanadas frente al mar.',
    'Una cabaña en Puerto Varas con vista al volcán.',
  ],
};
const MY_ANSWERS = [
  'Me pasa lo mismo, pero no te lo había dicho 🙈',
  'Fácil: cualquier cosa contigo, aunque sea ir al supermercado.',
  'Esa la tengo clarísima y creo que ya sabes cuál es.',
  'Lo pensé harto y me quedo con lo simple: estar tranquilos juntos.',
];

const pick = <T,>(arr: T[], seed: string) => arr[[...seed].reduce((a, c) => a + c.charCodeAt(0), 0) % arr.length];

function load(): DemoState | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}
const save = (s: DemoState) => localStorage.setItem(KEY, JSON.stringify(s));

async function partnerAnswer(s: DemoState, day: string): Promise<AnswerRow> {
  const key = await importKey(s.rawKey);
  const q = dailyQuestion(s.couple.id, s.couple.started_on, day);
  const text = pick(PARTNER_ANSWERS[q.category], day);
  return { user_id: PARTNER, day, question_id: q.id, body: await seal(key, { text }, ctx.answer(s.couple.id, day, PARTNER)), created_at: new Date().toISOString() };
}

/** Número pseudoaleatorio estable a partir de un texto. */
const roll = (seed: string) => [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 1000 / 1000;

/** Alex juega una ronda: conoce bastante bien a su pareja (acierta ~60%). */
async function partnerPlay(s: DemoState, round: number, mine?: QuizPlay): Promise<PlayRow & { kind: GameKind }> {
  const key = await importKey(s.rawKey);
  const qs = roundQuestions(s.couple.id, round);
  const play: QuizPlay = {
    ids: qs.map((q) => q.id),
    self: qs.map((q) => Math.floor(roll(`${q.id}:alex`) * 4)),
    guess: qs.map((q, i) => (mine && roll(`${q.id}:${round}:g`) < 0.6 ? mine.self[i] : Math.floor(roll(`${q.id}:${round}:x`) * 4))),
  };
  return { kind: 'conoces', user_id: PARTNER, round, body: await seal(key, play, ctx.play(s.couple.id, 'conoces', round, PARTNER)), created_at: new Date().toISOString() };
}

/** A Alex le gusta más o menos la mitad de cada mazo. */
async function ensurePartnerSwipes(s: DemoState) {
  if (s.swipes) return;
  const tk = await tagKey(await importKey(s.rawKey));
  s.swipes = [];
  for (const deck of Object.values(DECKS)) {
    for (const item of deck.items) {
      s.swipes.push({ user_id: PARTNER, deck: deck.id, tag: await blindTag(tk, tagText(deck.id, item.id)), liked: roll(`${item.id}:alex-gusta`) < 0.55, created_at: '' });
    }
  }
}

/** Recuerdos de ejemplo (sin fotos: las que suba la persona quedan en este navegador). */
async function ensureMemories(s: DemoState) {
  if (s.memories) return;
  const key = await importKey(s.rawKey);
  const today = localDay();
  const y = Number(today.slice(0, 4));
  const ejemplos: MemoryBody[] = [
    { kind: 'recuerdo', title: 'Primera cita', date: addDaysLocal(today, -731), emoji: '☕', note: 'Café que se transformó en cinco horas de conversación.', place: { name: 'Barrio Lastarria, Santiago', lat: -33.4378, lng: -70.6405 } },
    { kind: 'recuerdo', title: 'Escapada a Valparaíso', date: addDaysLocal(today, -540), emoji: '🎨', note: 'Nos perdimos buscando el ascensor y terminamos comiendo chorrillana.', place: { name: 'Cerro Alegre, Valparaíso', lat: -33.0425, lng: -71.6271 } },
    { kind: 'recuerdo', title: 'Primer viaje al sur', date: addDaysLocal(today, -300), emoji: '🌋', note: 'El volcán Osorno despejado justo el último día.', place: { name: 'Puerto Varas', lat: -41.3195, lng: -72.9854 } },
    { kind: 'recuerdo', title: 'Asado con los amigos', date: addDaysLocal(today, -365), emoji: '🔥', note: 'Un año exacto. Se quemó el pan, como siempre.', place: { name: 'Cajón del Maipo', lat: -33.6400, lng: -70.3500 } },
    { kind: 'recuerdo', title: 'Concierto bajo la lluvia', date: addDaysLocal(today, -60), emoji: '🎸', place: { name: 'Parque O\'Higgins, Santiago', lat: -33.4640, lng: -70.6610 } },
    { kind: 'fecha', title: 'Viaje a San Pedro de Atacama', date: addDaysLocal(today, 24), emoji: '🏜️', note: 'Ver las estrellas en el desierto.', place: { name: 'San Pedro de Atacama', lat: -22.9087, lng: -68.1997 } },
    { kind: 'fecha', title: 'Cumpleaños de Alex', date: `${y - 29}-${addDaysLocal(today, 9).slice(5)}`, emoji: '🎂', yearly: true },
  ];
  s.memories = [];
  for (const body of ejemplos) {
    const id = crypto.randomUUID();
    s.memories.push({ id, author: body.title.includes('Alex') ? DEMO_USER.id : PARTNER, body: await seal(key, body, ctx.memory(s.couple.id, id)), photo: null, created_at: body.date, updated_at: body.date });
  }
}

/** Crea la pareja de demostración con dos semanas de historia. Devuelve la llave y el código. */
export async function seedDemo(): Promise<{ rawKey: string; code: string; coupleId: string }> {
  const key = await generateCoupleKey();
  const rawKey = await exportKey(key);
  const code = generateRecoveryCode();
  const id = crypto.randomUUID();
  const today = localDay();
  const started = addDaysLocal(today, -20);
  const couple: CoupleRow = {
    id,
    started_on: started,
    invite_pending: false,
    wrapped_key: await wrapWithCode(key, code, 1000),
    key_check: await keyCheck(key, id),
    meta: await seal(key, { since: addDaysLocal(today, -731) }, ctx.meta(id)),
  };
  const members: MemberRow[] = [
    { user_id: DEMO_USER.id, joined_at: started, profile: await seal(key, { name: 'Tú' }, ctx.profile(id, DEMO_USER.id)) },
    { user_id: PARTNER, joined_at: started, profile: await seal(key, { name: 'Alex' }, ctx.profile(id, PARTNER)) },
  ];
  const s: DemoState = { couple, members, answers: [], rawKey, code };
  // historia: respondieron ambos casi todos los días (con un hueco para que la racha sea creíble)
  for (let i = 14; i >= 1; i--) {
    if (i === 9) continue;
    const day = addDaysLocal(today, -i);
    const q = dailyQuestion(id, started, day);
    s.answers.push({ user_id: DEMO_USER.id, day, question_id: q.id, body: await seal(key, { text: pick(MY_ANSWERS, day + 'x') }, ctx.answer(id, day, DEMO_USER.id)), created_at: day });
    s.answers.push(await partnerAnswer(s, day));
  }
  // una ronda de "¿Cuánto me conoces?" ya jugada
  const qs1 = roundQuestions(id, 1);
  const mine1: QuizPlay = { ids: qs1.map((q) => q.id), self: qs1.map((q) => Math.floor(roll(q.id + 'yo') * 4)), guess: qs1.map((q) => Math.floor(roll(q.id + 'yo-g') * 4)) };
  s.plays = [
    { kind: 'conoces', user_id: DEMO_USER.id, round: 1, body: await seal(key, mine1, ctx.play(id, 'conoces', 1, DEMO_USER.id)), created_at: addDaysLocal(today, -5) },
    await partnerPlay(s, 1, mine1),
  ];
  await ensurePartnerSwipes(s);
  await ensureMemories(s);
  save(s);
  return { rawKey, code, coupleId: id };
}

export const clearDemo = () => localStorage.removeItem(KEY);

export function demoBackend(): Backend {
  const listeners = new Set<(event: string, from: string) => void>();
  const authListeners = new Set<(u: User | null) => void>();
  const state = () => {
    const s = load();
    if (!s) throw new Error('La demo no está iniciada');
    return s;
  };
  const off = () => Promise.reject(new Error('No disponible en la demo'));

  return {
    kind: 'demo',
    async getUser() {
      return load() ? DEMO_USER : null;
    },
    onAuthChange(cb) {
      authListeners.add(cb);
      return () => authListeners.delete(cb);
    },
    signUp: off,
    signIn: off,
    async signOut() {
      clearDemo();
      authListeners.forEach((cb) => cb(null));
    },
    async getMembership() {
      const s = load();
      return s ? { couple: s.couple, members: s.members } : null;
    },
    createCouple: off,
    joinCouple: off,
    renewInvite: off,
    async updateMeta(meta) {
      const s = state();
      s.couple.meta = meta;
      save(s);
    },
    async updateProfile(profile) {
      const s = state();
      s.members = s.members.map((m) => (m.user_id === DEMO_USER.id ? { ...m, profile } : m));
      save(s);
    },
    async leaveCouple() {
      clearDemo();
      authListeners.forEach((cb) => cb(null));
    },
    async listAnswers() {
      const s = state();
      const mine = new Set(s.answers.filter((a) => a.user_id === DEMO_USER.id).map((a) => a.day));
      return s.answers.filter((a) => a.user_id === DEMO_USER.id || mine.has(a.day)).sort((a, b) => b.day.localeCompare(a.day));
    },
    async partnerAnswered(day) {
      return state().answers.some((a) => a.day === day && a.user_id === PARTNER);
    },
    async bothAnsweredDays() {
      const s = state();
      const count = new Map<string, number>();
      s.answers.forEach((a) => count.set(a.day, (count.get(a.day) ?? 0) + 1));
      return [...count].filter(([, n]) => n >= 2).map(([d]) => d).sort();
    },
    async submitAnswer(_coupleId, day, questionId, body) {
      const s = state();
      if (s.answers.some((a) => a.day === day && a.user_id === DEMO_USER.id)) throw new Error('Ya respondiste la pregunta de hoy');
      s.answers.push({ user_id: DEMO_USER.id, day, question_id: questionId, body, created_at: new Date().toISOString() });
      save(s);
      // Alex "escribe" y responde a los pocos segundos
      if (!s.answers.some((a) => a.day === day && a.user_id === PARTNER)) {
        setTimeout(async () => {
          const cur = load();
          if (!cur || cur.answers.some((a) => a.day === day && a.user_id === PARTNER)) return;
          cur.answers.push(await partnerAnswer(cur, day));
          save(cur);
          listeners.forEach((cb) => cb('respondio', PARTNER));
        }, 3500);
      }
    },
    async listPlays(kind) {
      const s = state();
      const plays = (s.plays ?? []).filter((p) => p.kind === kind);
      const mine = new Set(plays.filter((p) => p.user_id === DEMO_USER.id).map((p) => p.round));
      return plays.filter((p) => p.user_id === DEMO_USER.id || mine.has(p.round)).sort((a, b) => b.round - a.round);
    },
    async gameRounds(kind) {
      const map = new Map<number, { round: number; mine: boolean; partner: boolean }>();
      for (const p of (state().plays ?? []).filter((x) => x.kind === kind)) {
        const r = map.get(p.round) ?? { round: p.round, mine: false, partner: false };
        if (p.user_id === DEMO_USER.id) r.mine = true;
        else r.partner = true;
        map.set(p.round, r);
      }
      return [...map.values()].sort((a, b) => a.round - b.round);
    },
    async submitPlay(_id, kind, round, body) {
      const s = state();
      s.plays ??= [];
      if (s.plays.some((p) => p.kind === kind && p.round === round && p.user_id === DEMO_USER.id)) throw new Error('Ya jugaste esta ronda');
      s.plays.push({ kind, user_id: DEMO_USER.id, round, body, created_at: new Date().toISOString() });
      save(s);
      setTimeout(async () => {
        const cur = load();
        if (!cur || (cur.plays ?? []).some((p) => p.kind === kind && p.round === round && p.user_id === PARTNER)) return;
        const key = await importKey(cur.rawKey);
        const mine = await open<QuizPlay>(key, body, ctx.play(cur.couple.id, kind, round, DEMO_USER.id)).catch(() => undefined);
        (cur.plays ??= []).push(await partnerPlay(cur, round, mine));
        save(cur);
        listeners.forEach((cb) => cb('jugo', PARTNER));
      }, 3500);
    },
    async listSwipes(deck) {
      const s = state();
      if (!s.swipes) {
        await ensurePartnerSwipes(s);
        save(s);
      }
      const all = (s.swipes ?? []).filter((x) => x.deck === deck);
      const myLikes = new Set(all.filter((x) => x.user_id === DEMO_USER.id && x.liked).map((x) => x.tag));
      return all.filter((x) => x.user_id === DEMO_USER.id || (x.liked && myLikes.has(x.tag)));
    },
    async swipe(_id, deck, tag, liked) {
      const s = state();
      await ensurePartnerSwipes(s);
      if (!s.swipes!.some((x) => x.user_id === DEMO_USER.id && x.deck === deck && x.tag === tag)) {
        s.swipes!.push({ user_id: DEMO_USER.id, deck, tag, liked, created_at: new Date().toISOString() });
      }
      save(s);
    },
    async resetSwipes(deck) {
      const s = state();
      s.swipes = (s.swipes ?? []).filter((x) => !(x.user_id === DEMO_USER.id && x.deck === deck));
      save(s);
    },

    async listMemories() {
      const s = state();
      if (!s.memories) {
        await ensureMemories(s);
        save(s);
      }
      return s.memories ?? [];
    },
    async saveMemory(_c, id, body, photo, isNew) {
      const s = state();
      s.memories ??= [];
      const now = new Date().toISOString();
      if (isNew) s.memories.push({ id, author: DEMO_USER.id, body, photo, created_at: now, updated_at: now });
      else s.memories = s.memories.map((m) => (m.id === id ? { ...m, body, photo, updated_at: now } : m));
      save(s);
    },
    async deleteMemory(id) {
      const s = state();
      s.memories = (s.memories ?? []).filter((m) => m.id !== id);
      save(s);
    },
    async uploadPhoto(coupleId, photoId, bytes) {
      const path = `${coupleId}/${photoId}`;
      await idbSet(`demo-foto:${path}`, bytes);
      return path;
    },
    async downloadPhoto(path) {
      const b = await idbGet<Uint8Array<ArrayBuffer>>(`demo-foto:${path}`);
      if (!b) throw new Error('Foto no encontrada');
      return b;
    },
    async deletePhotos(paths) {
      for (const p of paths) await idbDel(`demo-foto:${p}`);
    },

    pushAvailable: false,
    pushPublicKey: off,
    savePushSubscription: off,
    getPushSubscription: async () => null,
    deletePushSubscription: async () => {},
    pushTest: off,

    subscribe(_id, onEvent) {
      listeners.add(onEvent);
      return () => listeners.delete(onEvent);
    },
    async notify() {},
  };
}

/** Datos locales de la demo (para que la app recupere la llave sin pedir código). */
export const demoSecrets = () => {
  const s = load();
  return s ? { rawKey: s.rawKey, code: s.code, coupleId: s.couple.id } : null;
};
