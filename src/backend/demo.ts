// Modo demo: todo vive en este navegador y "Alex" (la pareja simulada) responde solo.
// Sirve para mostrar la app en el portafolio sin crear cuenta. Usa el mismo cifrado que la real.
import { exportKey, generateCoupleKey, generateRecoveryCode, importKey, keyCheck, seal, wrapWithCode } from '@/lib/crypto';
import { ctx } from '@/lib/contexts';
import { addDaysLocal, localDay } from '@/lib/dates';
import { dailyQuestion, type Category } from '@/lib/questions';
import type { AnswerRow, Backend, CoupleRow, MemberRow, User } from './types';

const KEY = 'nosotros-demo';
export const DEMO_USER: User = { id: 'demo-tu', email: 'demo@nosotros.app' };
const PARTNER = 'demo-alex';

interface DemoState {
  couple: CoupleRow;
  members: MemberRow[];
  answers: AnswerRow[];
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
