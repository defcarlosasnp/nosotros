// "¿Cuánto me conoces?": rondas de 5 preguntas con 4 alternativas.
// Cada uno responde sobre sí mismo y adivina lo que respondió el otro.
// Los ids son fijos: agregar preguntas nuevas al final, nunca cambiar el id de una existente.

export interface QuizQuestion {
  id: string;
  self: string; // cómo se le pregunta a quien responde sobre sí
  other: string; // cómo se pregunta al adivinar; {n} = nombre de la pareja
  options: [string, string, string, string];
}

type Raw = [string, string, string, [string, string, string, string]];
const RAW: Raw[] = [
  ['domingo', '¿Qué prefieres un domingo?', '¿Qué prefiere {n} un domingo?', ['Dormir hasta tarde', 'Salir temprano a pasear', 'Maratón de series', 'Juntarme con la familia']],
  ['comida-rapida', '¿Qué pedirías de delivery ahora mismo?', '¿Qué pediría {n} de delivery ahora mismo?', ['Sushi', 'Pizza', 'Completos', 'Hamburguesa']],
  ['vacaciones', '¿Vacaciones ideales?', '¿Cuáles son las vacaciones ideales de {n}?', ['Playa y descanso', 'Montaña y naturaleza', 'Ciudad y museos', 'Aventura y deportes']],
  ['manana', '¿Cómo eres en la mañana?', '¿Cómo es {n} en la mañana?', ['Despierto/a al tiro', 'Zombie hasta el café', 'Pongo 5 alarmas', 'Ni me hables']],
  ['superpoder', '¿Qué superpoder elegirías?', '¿Qué superpoder elegiría {n}?', ['Volar', 'Teletransportarme', 'Leer mentes', 'Detener el tiempo']],
  ['bebida', '¿Qué tomas para relajarte?', '¿Qué toma {n} para relajarse?', ['Un tecito', 'Un cafecito', 'Una cervecita', 'Un vinito']],
  ['estres', '¿Qué haces cuando estás con estrés?', '¿Qué hace {n} cuando está con estrés?', ['Me encierro a estar solo/a', 'Hago ejercicio', 'Como', 'Hablo con alguien']],
  ['pelea', 'Después de una discusión, tú…', 'Después de una discusión, {n}…', ['Quiero hablarlo al tiro', 'Necesito mi espacio', 'Hago como que nada pasó', 'Busco hacer reír']],
  ['regalo', '¿Qué regalo te hace más feliz?', '¿Qué regalo hace más feliz a {n}?', ['Algo hecho a mano', 'Una experiencia', 'Algo que necesito', 'Comida rica']],
  ['cine', '¿Qué tipo de película eliges?', '¿Qué tipo de película elige {n}?', ['Comedia', 'Terror', 'Acción', 'Romántica']],
  ['estacion', '¿Tu estación favorita?', '¿La estación favorita de {n}?', ['Primavera', 'Verano', 'Otoño', 'Invierno']],
  ['carrete', 'En un carrete tú eres…', 'En un carrete {n} es…', ['El/la que baila todo', 'El/la que conversa en la cocina', 'El/la que se va temprano', 'El/la DJ']],
  ['mascota', '¿Perro o gato?', '¿{n} es más de perro o de gato?', ['Perro', 'Gato', 'Los dos', 'Ninguno']],
  ['miedo', '¿Qué te da más miedo?', '¿Qué le da más miedo a {n}?', ['Las arañas', 'Las alturas', 'Hablar en público', 'La oscuridad']],
  ['dulce', '¿Qué dulce no puedes resistir?', '¿Qué dulce no puede resistir {n}?', ['Chocolate', 'Helado', 'Kuchen o torta', 'Sopaipillas pasadas']],
  ['viaje-pais', '¿A dónde viajarías mañana?', '¿A dónde viajaría {n} mañana?', ['Japón', 'Italia', 'Brasil', 'México']],
  ['musica', '¿Qué música pones en el auto?', '¿Qué música pone {n} en el auto?', ['Reggaetón', 'Rock', 'Pop', 'Cumbia o cachengue']],
  ['dormir', '¿Cómo duermes?', '¿Cómo duerme {n}?', ['Como piedra', 'Me muevo entero/a', 'Me robo las tapas', 'Hablo dormido/a']],
  ['plata', 'Si te sobran 100 lucas…', 'Si a {n} le sobran 100 lucas…', ['Las ahorro', 'Me doy un gustito', 'Salimos a comer', 'Un regalo para alguien']],
  ['cumple', '¿Cómo quieres pasar tu cumpleaños?', '¿Cómo quiere pasar {n} su cumpleaños?', ['Fiesta grande', 'Cena tranquila', 'Viajando', 'Que nadie se acuerde']],
  ['red-social', '¿Qué app usas más?', '¿Qué app usa más {n}?', ['WhatsApp', 'Instagram', 'TikTok', 'YouTube']],
  ['cocina', 'En la cocina tú…', 'En la cocina {n}…', ['Cocino rico', 'Sobrevivo con lo básico', 'Lavo la loza', 'Mejor pedir delivery']],
  ['enfermo', 'Cuando te enfermas…', 'Cuando {n} se enferma…', ['Me hago el/la fuerte', 'Necesito regaloneo', 'Me pongo dramático/a', 'Sigo como si nada']],
  ['orden', '¿Qué tan ordenado/a eres?', '¿Qué tan ordenado/a es {n}?', ['Todo en su lugar', 'Desorden organizado', 'Depende del día', 'Caos total']],
  ['juego', '¿Qué juego prefieres?', '¿Qué juego prefiere {n}?', ['Videojuegos', 'Juegos de mesa', 'Cartas', 'Ninguno, me aburren']],
  ['cita', '¿Cita perfecta?', '¿Cuál es la cita perfecta para {n}?', ['Cena elegante', 'Picnic', 'Cine y comida chatarra', 'Algo nuevo y loco']],
  ['lenguaje-amor', '¿Cómo te gusta recibir cariño?', '¿Cómo le gusta recibir cariño a {n}?', ['Palabras bonitas', 'Abrazos y contacto', 'Que me ayuden con algo', 'Tiempo juntos']],
  ['once', '¿Qué no puede faltar en la once?', '¿Qué no puede faltar en la once de {n}?', ['Palta', 'Marraqueta', 'Queso y jamón', 'Algo dulce']],
  ['frio', 'Hace frío, tú…', 'Hace frío, {n}…', ['Me pongo cinco capas', 'Guatero y cama', 'Ni lo siento', 'Reclamo todo el día']],
  ['lugar-casa', '¿Tu rincón favorito de la casa?', '¿El rincón favorito de {n} en la casa?', ['La cama', 'El sillón', 'La cocina', 'El baño (ducha larga)']],
  ['serie-genero', '¿Qué serie te engancha?', '¿Qué serie engancha a {n}?', ['Crimen o misterio', 'Comedia', 'Fantasía', 'Reality']],
  ['tarde', '¿Sueles llegar…?', '¿{n} suele llegar…?', ['Antes de la hora', 'Justo a la hora', 'Cinco minutos tarde', 'Muy tarde, sorry']],
  ['deporte', '¿Qué ejercicio prefieres?', '¿Qué ejercicio prefiere {n}?', ['Gimnasio', 'Correr o bici', 'Bailar', 'El sillón cuenta']],
  ['heroe', '¿Con qué personaje te identificas?', '¿Con qué tipo de personaje se identifica {n}?', ['El héroe', 'El chistoso', 'El sabio', 'El villano incomprendido']],
  ['ahorro', '¿En qué gastas de más?', '¿En qué gasta de más {n}?', ['Comida', 'Ropa', 'Tecnología', 'Salidas']],
  ['madrugar', '¿Noche o mañana?', '¿{n} es más de noche o de mañana?', ['Noctámbulo/a total', 'Mañanero/a', 'Ninguno, siempre con sueño', 'Depende']],
  ['playlist', '¿Cantas en la ducha?', '¿{n} canta en la ducha?', ['Siempre, concierto completo', 'A veces', 'Solo tarareo', 'Nunca']],
  ['viaje-modo', 'En un viaje tú eres…', 'En un viaje {n} es…', ['El/la que planifica todo', 'El/la que improvisa', 'El/la que saca fotos', 'El/la que se pierde']],
  ['mensaje', '¿Cómo respondes los mensajes?', '¿Cómo responde los mensajes {n}?', ['Al tiro', 'Cuando me acuerdo', 'Con audios', 'Con stickers']],
  ['postre', 'Postre chileno favorito:', 'Postre chileno favorito de {n}:', ['Leche asada', 'Mote con huesillo', 'Torta de mil hojas', 'Calzones rotos']],
  ['sueno', '¿Cuál es tu sueño más grande?', '¿Cuál es el sueño más grande de {n}?', ['Viajar por el mundo', 'Tener mi casa', 'Emprender', 'Formar familia']],
  ['enojo', '¿Qué te enoja más?', '¿Qué enoja más a {n}?', ['Que me interrumpan', 'Esperar', 'El desorden', 'Que me mientan']],
  ['tele', '¿Quién tiene el control remoto?', 'Según {n}, ¿quién tiene el control remoto?', ['Yo, obvio', 'Mi pareja', 'Nos turnamos', 'Lo perdimos']],
  ['fin-de-semana', 'Plan de viernes en la noche:', 'Plan de viernes en la noche de {n}:', ['Salir a carretear', 'Película y pijama', 'Cena con amigos', 'Dormir temprano']],
  ['abrazo', '¿Cucharita grande o chica?', '¿{n} es cucharita grande o chica?', ['Grande', 'Chica', 'Depende del día', 'Necesito mi espacio para dormir']],
  ['regalo-olvido', 'Si se te olvida una fecha importante…', 'Si a {n} se le olvida una fecha importante…', ['Nunca se me olvida', 'Improviso algo rápido', 'Lo confieso y pido perdón', 'Hago como que lo planeé']],
  ['comida-odio', '¿Qué comida no soportas?', '¿Qué comida no soporta {n}?', ['Hígado', 'Porotos con riendas', 'Cebolla cruda', 'Mariscos']],
  ['vejez', '¿Cómo te imaginas de viejito/a?', '¿Cómo se imagina {n} de viejito/a?', ['Viajando', 'En el campo con huerto', 'Con muchos nietos', 'Jugando videojuegos igual']],
  ['risa', '¿Qué te hace reír más?', '¿Qué hace reír más a {n}?', ['Memes', 'Chistes malos', 'Videos de caídas', 'Las tallas de mi pareja']],
  ['primer-dia', '¿Cómo te sentiste en nuestra primera cita?', '¿Cómo se sintió {n} en su primera cita?', ['Nervioso/a', 'Muy cómodo/a', 'Emocionado/a', 'No me acuerdo 🙈']],
];

export const QUIZ: QuizQuestion[] = RAW.map(([id, self, other, options]) => ({ id, self, other, options }));
const byId = new Map(QUIZ.map((q) => [q.id, q]));
export const quizById = (id: string) => byId.get(id);

export const PER_ROUND = 5;

function hash(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
function shuffled<T>(arr: T[], seed: string) {
  const out = arr.slice();
  let s = hash(seed);
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Preguntas de una ronda (1, 2, 3…). Recorre todo el banco antes de repetir. */
export function roundQuestions(coupleId: string, round: number): QuizQuestion[] {
  const perCycle = Math.floor(QUIZ.length / PER_ROUND);
  const cycle = Math.floor((round - 1) / perCycle);
  const idx = (round - 1) % perCycle;
  return shuffled(QUIZ, `${coupleId}:conoces:${cycle}`).slice(idx * PER_ROUND, idx * PER_ROUND + PER_ROUND);
}

/** Lo que cada uno guarda (cifrado) al jugar una ronda. */
export interface QuizPlay {
  ids: string[]; // preguntas de la ronda, para que el historial no dependa del orden
  self: number[]; // mis respuestas sobre mí
  guess: number[]; // lo que creo que respondió mi pareja
}

/** Aciertos de `guesser` adivinando a `target`. */
export function score(guesser: QuizPlay, target: QuizPlay): number {
  return guesser.guess.reduce((n, g, i) => n + (g === target.self[i] ? 1 : 0), 0);
}

export interface RoundState {
  round: number;
  mine: boolean;
  partner: boolean;
}

/**
 * Qué ronda mostrar: primero una que mi pareja ya jugó y yo no; si no, la última que jugué
 * esperando a mi pareja; si no, una ronda nueva.
 */
export function currentRound(rounds: RoundState[]): { round: number; status: 'jugar' | 'te-espera' | 'esperando' } {
  const pending = rounds.find((r) => r.partner && !r.mine);
  if (pending) return { round: pending.round, status: 'te-espera' };
  const waiting = rounds.find((r) => r.mine && !r.partner);
  if (waiting) return { round: waiting.round, status: 'esperando' };
  const max = rounds.reduce((m, r) => Math.max(m, r.round), 0);
  return { round: max + 1, status: 'jugar' };
}
