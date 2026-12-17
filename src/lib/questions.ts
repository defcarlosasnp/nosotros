// Banco de preguntas y elección de la "pregunta del día".
// Ambos ven la misma pregunta: se elige de forma determinista según la pareja y la fecha,
// recorriendo el banco en un orden propio de cada pareja (no se repite hasta agotarlo).
import { differenceInCalendarDays, parseISO } from 'date-fns';

export type Category = 'divertida' | 'recuerdos' | 'profunda' | 'futuro' | 'gustos' | 'hipotetica';

export interface Question {
  id: string;
  text: string;
  category: Category;
}

export const CATEGORY_LABEL: Record<Category, string> = {
  divertida: 'Para reírse',
  recuerdos: 'Recuerdos',
  profunda: 'Profunda',
  futuro: 'Futuro',
  gustos: 'Gustos',
  hipotetica: '¿Y si…?',
};

const RAW: [Category, string][] = [
  // Para reírse
  ['divertida', '¿Cuál es la cosa más ridícula que me has visto hacer?'],
  ['divertida', 'Si fuéramos personajes de una teleserie, ¿cómo se llamaría y de qué trataría?'],
  ['divertida', '¿Qué apodo me pondrías si no pudieras usar mi nombre nunca más?'],
  ['divertida', '¿Qué canción describe perfecto cómo soy cuando tengo hambre?'],
  ['divertida', 'Si yo fuera un animal, ¿cuál sería y por qué?'],
  ['divertida', '¿Cuál es la manía mía que más te da risa?'],
  ['divertida', 'Si tuviéramos un programa de cocina juntos, ¿cómo se llamaría?'],
  ['divertida', '¿Qué harías si por un día fueras yo?'],
  ['divertida', '¿Cuál es el peor regalo que podrías hacerme a propósito?'],
  ['divertida', '¿Qué emoji me representa mejor?'],
  ['divertida', '¿Cuál sería nuestro nombre de dúo si fuéramos ladrones de película?'],
  ['divertida', '¿Qué excusa inventarías para no ir a un carrete aburrido conmigo?'],
  ['divertida', 'Si nuestra relación tuviera un olor, ¿cuál sería?'],
  ['divertida', '¿Qué frase digo tanto que podrías imitarme con los ojos cerrados?'],
  ['divertida', 'Si tuvieras que describirme solo con tres comidas, ¿cuáles serían?'],
  ['divertida', '¿Quién de los dos sobreviviría más tiempo en un apocalipsis zombie? ¿Por qué?'],
  ['divertida', '¿Cuál es la discusión más absurda que hemos tenido?'],
  ['divertida', 'Si yo fuera un videojuego, ¿de qué género sería?'],
  ['divertida', '¿Qué superpoder inútil me darías?'],
  ['divertida', '¿Qué haría yo si ganara un premio en vivo en la tele?'],
  // Recuerdos
  ['recuerdos', '¿Qué fue lo primero que pensaste de mí?'],
  ['recuerdos', '¿Cuál es tu recuerdo favorito de nuestra primera cita?'],
  ['recuerdos', '¿En qué momento supiste que te gustaba de verdad?'],
  ['recuerdos', '¿Cuál ha sido nuestro mejor viaje o paseo juntos?'],
  ['recuerdos', '¿Qué momento juntos te gustaría volver a vivir exactamente igual?'],
  ['recuerdos', '¿Cuál fue la primera canción que asociaste conmigo?'],
  ['recuerdos', '¿Qué día te reíste más conmigo?'],
  ['recuerdos', '¿Cuál es la comida más rica que hemos compartido?'],
  ['recuerdos', '¿Qué regalo mío es el que más te gustó?'],
  ['recuerdos', '¿Qué momento difícil superamos juntos que te hizo sentir orgulloso u orgullosa?'],
  ['recuerdos', '¿Qué detalle mío de los primeros meses todavía recuerdas?'],
  ['recuerdos', '¿Cuál fue la primera vez que te sentiste en casa conmigo?'],
  ['recuerdos', '¿Qué foto nuestra elegirías para un cuadro?'],
  ['recuerdos', '¿Cuál ha sido nuestra mejor Navidad o Año Nuevo juntos?'],
  ['recuerdos', '¿Qué conversación nuestra nunca vas a olvidar?'],
  ['recuerdos', '¿Qué lugar te recuerda a mí cada vez que pasas por ahí?'],
  ['recuerdos', '¿Qué fue lo más espontáneo que hemos hecho?'],
  ['recuerdos', '¿Cuándo fue la última vez que te sorprendí?'],
  // Profundas
  ['profunda', '¿Qué es lo que más valoras de nuestra relación?'],
  ['profunda', '¿Qué cosa pequeña que hago te hace sentir querido o querida?'],
  ['profunda', '¿En qué te he ayudado a crecer como persona?'],
  ['profunda', '¿Qué te gustaría que hiciéramos más seguido?'],
  ['profunda', '¿Hay algo que te cueste decirme? Puedes decirlo aquí.'],
  ['profunda', '¿Cómo te gusta que te cuide cuando estás mal?'],
  ['profunda', '¿Qué miedo tienes que quizás no te he preguntado?'],
  ['profunda', '¿Qué aprendiste de tu familia sobre el amor?'],
  ['profunda', '¿Qué significa para ti sentirte en paz?'],
  ['profunda', '¿Qué es algo de ti que te gustaría que yo conociera mejor?'],
  ['profunda', '¿Cuál es tu forma favorita de recibir cariño?'],
  ['profunda', '¿De qué estás orgulloso u orgullosa este año?'],
  ['profunda', '¿Qué te gustaría que te dijera más seguido?'],
  ['profunda', '¿Qué cosa de nosotros no cambiarías por nada?'],
  ['profunda', '¿Qué te preocupa últimamente?'],
  ['profunda', '¿Qué haces cuando necesitas espacio, y cómo puedo respetarlo?'],
  ['profunda', '¿Qué sueño tuyo sientes que todavía no te he preguntado?'],
  ['profunda', '¿Qué agradeces hoy?'],
  ['profunda', '¿Qué te hace sentir más tú mismo o tú misma?'],
  ['profunda', '¿Cómo podemos discutir mejor cuando no estamos de acuerdo?'],
  // Futuro
  ['futuro', '¿Dónde te imaginas que estaremos en cinco años?'],
  ['futuro', '¿Qué lugar del mundo quieres que conozcamos juntos sí o sí?'],
  ['futuro', '¿Cómo sería nuestra casa ideal?'],
  ['futuro', '¿Qué tradición te gustaría que inventáramos?'],
  ['futuro', '¿Qué quieres aprender este año? ¿Lo aprendemos juntos?'],
  ['futuro', '¿Qué cita te gustaría que tuviéramos el próximo mes?'],
  ['futuro', '¿Cómo te imaginas un domingo perfecto en diez años?'],
  ['futuro', '¿Qué proyecto podríamos hacer juntos?'],
  ['futuro', '¿Qué mascota tendríamos y cómo se llamaría?'],
  ['futuro', '¿Qué meta de ahorro te gustaría que tuviéramos?'],
  ['futuro', '¿Qué cosa nueva quieres probar conmigo antes de fin de año?'],
  ['futuro', '¿Cómo te gustaría celebrar nuestro próximo aniversario?'],
  ['futuro', 'Si pudiéramos vivir un año en otra ciudad, ¿cuál sería?'],
  ['futuro', '¿Qué hábito te gustaría que construyéramos juntos?'],
  ['futuro', '¿Qué experiencia quieres que tengamos antes de los 40?'],
  // Gustos
  ['gustos', '¿Cuál es tu película favorita para ver conmigo?'],
  ['gustos', '¿Qué comida podrías comer todos los días sin aburrirte?'],
  ['gustos', '¿Qué canción no puede faltar en nuestra playlist?'],
  ['gustos', '¿Playa o montaña? ¿Y conmigo?'],
  ['gustos', '¿Qué serie deberíamos empezar a ver juntos?'],
  ['gustos', '¿Cuál es tu plan de sábado ideal?'],
  ['gustos', '¿Qué olor te pone de buen ánimo?'],
  ['gustos', '¿Qué juego (de mesa o videojuego) te gustaría que jugáramos más?'],
  ['gustos', '¿Café, té o mate? ¿Y cómo lo tomas?'],
  ['gustos', '¿Cuál es tu once perfecta?'],
  ['gustos', '¿Qué libro, podcast o video te gustaría que viera?'],
  ['gustos', '¿Qué estación del año te gusta más y qué hacemos en ella?'],
  ['gustos', '¿Cuál es tu comida chilena favorita?'],
  ['gustos', '¿Qué ropa mía te gusta más?'],
  ['gustos', '¿Qué es lo que más te gusta de mi forma de ser?'],
  // Hipotéticas
  ['hipotetica', 'Si nos ganáramos el Loto mañana, ¿qué es lo primero que haríamos?'],
  ['hipotetica', 'Si pudieras repetir un día de tu vida, ¿cuál sería?'],
  ['hipotetica', 'Si pudiéramos cenar con cualquier persona famosa, ¿a quién invitaríamos?'],
  ['hipotetica', 'Si tuviéramos que abrir un negocio juntos, ¿de qué sería?'],
  ['hipotetica', 'Si pudieras saber una sola cosa del futuro, ¿qué preguntarías?'],
  ['hipotetica', 'Si nos quedáramos atrapados en una isla, ¿qué tres cosas llevarías?'],
  ['hipotetica', 'Si pudieras vivir en cualquier época, ¿cuál elegirías para nosotros?'],
  ['hipotetica', 'Si tuviéramos un día libre sin celulares, ¿qué haríamos?'],
  ['hipotetica', 'Si pudieras cambiar una sola cosa del mundo, ¿qué sería?'],
  ['hipotetica', 'Si nuestra historia fuera una película, ¿quién nos interpretaría?'],
  ['hipotetica', 'Si pudieras dominar un talento al instante, ¿cuál elegirías?'],
  ['hipotetica', 'Si pudiéramos teletransportarnos a un lugar ahora mismo, ¿dónde iríamos?'],
  ['hipotetica', 'Si tuvieras que escribir mi biografía, ¿cómo empezaría?'],
  ['hipotetica', 'Si pudiéramos tener una casa en cualquier lugar de Chile, ¿dónde sería?'],
  ['hipotetica', 'Si fueras director o directora de un festival, ¿qué artistas traerías?'],
];

export const QUESTIONS: Question[] = RAW.map(([category, text], i) => ({ id: `q${String(i + 1).padStart(3, '0')}`, text, category }));

/** Generador pseudoaleatorio con semilla (mulberry32). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Orden propio de cada pareja (se rebaraja en cada vuelta completa al banco). */
function orderFor(coupleId: string, round: number) {
  const idx = QUESTIONS.map((_, i) => i);
  const r = rng(hash(`${coupleId}:${round}`));
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

/** Pregunta del día para la pareja. `since` es el día en que se creó la pareja. */
export function dailyQuestion(coupleId: string, since: string, day: string): Question {
  const n = Math.max(0, differenceInCalendarDays(parseISO(day), parseISO(since)));
  const round = Math.floor(n / QUESTIONS.length);
  return QUESTIONS[orderFor(coupleId, round)[n % QUESTIONS.length]];
}

/**
 * Racha: días seguidos (hasta hoy o ayer) en que AMBOS respondieron.
 * `bothDays` son los días 'YYYY-MM-DD' en que respondieron los dos.
 */
export function streak(bothDays: string[], today: string): number {
  const set = new Set(bothDays);
  let d = parseISO(today);
  // si hoy aún no responden los dos, la racha sigue viva desde ayer
  if (!set.has(today)) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  let n = 0;
  for (;;) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!set.has(key)) return n;
    n++;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  }
}

/** Días juntos desde la fecha en que empezaron (incluye el día de hoy). */
export function daysTogether(since: string, today: string) {
  return Math.max(0, differenceInCalendarDays(parseISO(today), parseISO(since)));
}
