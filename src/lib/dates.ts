import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';

/** Fecha local YYYY-MM-DD (no usar toISOString: cambia el día según la zona horaria). */
export function localDay(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDaysLocal(day: string, n: number) {
  const d = parseISO(day);
  return localDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

export const prettyDay = (day: string) => format(parseISO(day), "EEEE d 'de' MMMM", { locale: es });
export const shortDay = (day: string) => format(parseISO(day), "d MMM yyyy", { locale: es });
