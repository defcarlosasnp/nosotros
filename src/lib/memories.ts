// Recuerdos (pasado) y fechas (cuentas regresivas, opcionalmente cada año).
import { differenceInCalendarDays, parseISO } from 'date-fns';

export interface Place {
  name: string;
  lat: number;
  lng: number;
}

/** Contenido cifrado de un recuerdo o fecha. */
export interface MemoryBody {
  kind: 'recuerdo' | 'fecha';
  title: string;
  date: string; // YYYY-MM-DD
  note?: string;
  emoji?: string;
  place?: Place;
  yearly?: boolean; // cumpleaños, aniversarios…
}

export interface Memory extends MemoryBody {
  id: string;
  author: string | null;
  photo: string | null;
  createdAt: string;
  virtual?: boolean; // generado por la app (p. ej. el aniversario desde Ajustes)
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Próxima vez que ocurre la fecha (hoy incluido). Para fechas de una vez, la misma fecha. */
export function nextOccurrence(date: string, yearly: boolean | undefined, today: string): string {
  if (!yearly) return date;
  const [, m, d] = date.split('-').map(Number);
  const [ty] = today.split('-').map(Number);
  for (const y of [ty, ty + 1]) {
    // 29 de febrero en año no bisiesto → 28
    const day = m === 2 && d === 29 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 28 : d;
    const candidate = `${y}-${pad(m)}-${pad(day)}`;
    if (candidate >= today) return candidate;
  }
  return date;
}

export const daysUntil = (date: string, today: string) => differenceInCalendarDays(parseISO(date), parseISO(today));

/** Años que se cumplen en la próxima ocurrencia (para "3 años juntos"). */
export const yearsAt = (date: string, occurrence: string) => Number(occurrence.slice(0, 4)) - Number(date.slice(0, 4));

/** Fechas que vienen, ordenadas por cercanía. */
export function upcoming(items: Memory[], today: string) {
  return items
    .filter((m) => m.kind === 'fecha')
    .map((m) => ({ m, on: nextOccurrence(m.date, m.yearly, today) }))
    .filter((x) => x.on >= today)
    .map((x) => ({ ...x, days: daysUntil(x.on, today) }))
    .sort((a, b) => a.days - b.days);
}

/** Línea de tiempo: recuerdos y fechas únicas que ya pasaron, del más nuevo al más antiguo. */
export function timeline(items: Memory[], today: string) {
  return items.filter((m) => m.date <= today && (m.kind === 'recuerdo' || !m.yearly)).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

/** "Un día como hoy": recuerdos del mismo día y mes de años anteriores. */
export function onThisDay(items: Memory[], today: string) {
  return timeline(items, today).filter((m) => m.date.slice(5) === today.slice(5) && m.date < today);
}

/** Agrupa la línea de tiempo por año (para los separadores). */
export function byYear(items: Memory[]) {
  const map = new Map<string, Memory[]>();
  for (const m of items) map.set(m.date.slice(0, 4), [...(map.get(m.date.slice(0, 4)) ?? []), m]);
  return [...map.entries()];
}

export function countdownLabel(days: number) {
  if (days === 0) return '¡Hoy!';
  if (days === 1) return 'Mañana';
  if (days < 60) return `En ${days} días`;
  const months = Math.round(days / 30.4);
  return `En ${months} meses`;
}
