// Mapa de recuerdos (Leaflet + teselas de CARTO/OpenStreetMap). Se carga solo al abrir el mapa.
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Memory } from '@/lib/memories';
import { shortDay } from '@/lib/dates';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function MemoryMap({ items, onOpen, height = 420 }: { items: Memory[]; onOpen?: (id: string) => void; height?: number }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true }).setView([-33.45, -70.66], 5);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(m);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const layer = L.layerGroup().addTo(m);
    const withPlace = items.filter((i) => i.place);
    for (const it of withPlace) {
      const icon = L.divIcon({ className: 'nos-pin', html: `<span><i>${esc(it.emoji || "📍")}</i></span>`, iconSize: [40, 40], iconAnchor: [20, 38] });
      const mk = L.marker([it.place!.lat, it.place!.lng], { icon }).addTo(layer);
      mk.bindPopup(`<b>${esc(it.title)}</b><br><span>${esc(shortDay(it.date))} · ${esc(it.place!.name)}</span>`);
      if (onOpen) mk.on('popupopen', (e) => e.popup.getElement()?.addEventListener('click', () => onOpen(it.id), { once: true }));
    }
    if (withPlace.length === 1) m.setView([withPlace[0].place!.lat, withPlace[0].place!.lng], 12);
    else if (withPlace.length > 1) m.fitBounds(L.latLngBounds(withPlace.map((i) => [i.place!.lat, i.place!.lng])), { padding: [40, 40], maxZoom: 12 });
    return () => {
      layer.remove();
    };
  }, [items, onOpen]);

  return <div ref={el} className="overflow-hidden rounded-3xl border border-border" style={{ height }} data-testid="map" />;
}
