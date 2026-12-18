import { describe, expect, it } from 'vitest';
import { countdownLabel, nextOccurrence, onThisDay, timeline, upcoming, yearsAt, type Memory } from './memories';

const mem = (p: Partial<Memory>): Memory => ({ id: Math.random().toString(), author: null, photo: null, createdAt: '', kind: 'recuerdo', title: 'x', date: '2026-01-01', ...p });

describe('fechas', () => {
  it('próxima ocurrencia anual', () => {
    expect(nextOccurrence('1995-03-10', true, '2026-12-18')).toBe('2027-03-10');
    expect(nextOccurrence('1995-12-25', true, '2026-12-18')).toBe('2026-12-25');
    expect(nextOccurrence('1995-12-18', true, '2026-12-18')).toBe('2026-12-18');
    expect(nextOccurrence('2000-02-29', true, '2026-12-18')).toBe('2027-02-28');
    expect(nextOccurrence('2027-05-01', false, '2026-12-18')).toBe('2027-05-01');
    expect(yearsAt('2022-02-14', '2027-02-14')).toBe(5);
  });

  it('próximas, línea de tiempo y un día como hoy', () => {
    const items = [
      mem({ title: 'viaje', kind: 'fecha', date: '2026-12-30' }),
      mem({ title: 'cumple', kind: 'fecha', date: '1994-01-05', yearly: true }),
      mem({ title: 'pasada', kind: 'fecha', date: '2026-06-01' }),
      mem({ title: 'playa', date: '2025-12-18' }),
      mem({ title: 'cine', date: '2026-11-02' }),
    ];
    const t = '2026-12-18';
    expect(upcoming(items, t).map((x) => [x.m.title, x.days])).toEqual([['viaje', 12], ['cumple', 18]]);
    expect(timeline(items, t).map((m) => m.title)).toEqual(['cine', 'pasada', 'playa']);
    expect(onThisDay(items, t).map((m) => m.title)).toEqual(['playa']);
  });

  it('etiquetas', () => {
    expect(countdownLabel(0)).toBe('¡Hoy!');
    expect(countdownLabel(1)).toBe('Mañana');
    expect(countdownLabel(12)).toBe('En 12 días');
    expect(countdownLabel(200)).toBe('En 7 meses');
  });
});
