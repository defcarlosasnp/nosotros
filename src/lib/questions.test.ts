import { describe, expect, it } from 'vitest';
import { addDays, format, parseISO } from 'date-fns';
import { QUESTIONS, dailyQuestion, daysTogether, streak } from './questions';

const d = (base: string, n: number) => format(addDays(parseISO(base), n), 'yyyy-MM-dd');

describe('pregunta del día', () => {
  it('es la misma para ambos y estable', () => {
    const id = '7d1c3a1e-0000-4000-8000-000000000001';
    expect(dailyQuestion(id, '2026-01-01', '2026-03-10')).toEqual(dailyQuestion(id, '2026-01-01', '2026-03-10'));
  });

  it('no repite hasta recorrer todo el banco', () => {
    const id = '7d1c3a1e-0000-4000-8000-000000000002';
    const seen = new Set<string>();
    for (let i = 0; i < QUESTIONS.length; i++) seen.add(dailyQuestion(id, '2026-01-01', d('2026-01-01', i)).id);
    expect(seen.size).toBe(QUESTIONS.length);
  });

  it('parejas distintas tienen órdenes distintos', () => {
    const a = Array.from({ length: 10 }, (_, i) => dailyQuestion('a', '2026-01-01', d('2026-01-01', i)).id);
    const b = Array.from({ length: 10 }, (_, i) => dailyQuestion('b', '2026-01-01', d('2026-01-01', i)).id);
    expect(a).not.toEqual(b);
  });

  it('ids únicos', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
  });
});

describe('racha y días juntos', () => {
  it('cuenta días seguidos', () => {
    expect(streak(['2026-05-01', '2026-05-02', '2026-05-03'], '2026-05-03')).toBe(3);
    expect(streak(['2026-05-01', '2026-05-02'], '2026-05-03')).toBe(2);
    expect(streak(['2026-05-01'], '2026-05-03')).toBe(0);
    expect(streak([], '2026-05-03')).toBe(0);
  });
  it('días juntos', () => {
    expect(daysTogether('2025-12-17', '2026-12-17')).toBe(365);
  });
});
