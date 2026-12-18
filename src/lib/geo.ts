// Búsqueda de lugares con OpenStreetMap (Nominatim). Solo se envía el texto buscado.
import type { Place } from './memories';

export async function searchPlaces(q: string, signal?: AbortSignal): Promise<Place[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=es&q=${encodeURIComponent(q)}`;
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error('No se pudo buscar el lugar');
  const data = (await r.json()) as { display_name: string; lat: string; lon: string; name?: string }[];
  return data.map((d) => ({ name: shortName(d.display_name), lat: Number(d.lat), lng: Number(d.lon) }));
}

/** "Cerro Alegre, Valparaíso, Provincia de Valparaíso, Región de Valparaíso, Chile" → "Cerro Alegre, Valparaíso" */
export function shortName(full: string) {
  const parts = full.split(',').map((s) => s.trim()).filter((s) => !/^(Provincia|Región|Comuna)\b/i.test(s) && !/^\d{4,}$/.test(s));
  return parts.slice(0, 2).join(', ');
}

export function currentPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error('Este dispositivo no entrega ubicación'));
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => rej(new Error('No se pudo obtener tu ubicación (revisa el permiso)')),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  });
}

/** Nombre aproximado de unas coordenadas. */
export async function reverseName(lat: number, lng: number): Promise<string> {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&accept-language=es&lat=${lat}&lon=${lng}`);
    const d = (await r.json()) as { display_name?: string };
    return d.display_name ? shortName(d.display_name) : 'Ubicación marcada';
  } catch {
    return 'Ubicación marcada';
  }
}
