import { describe, expect, it } from 'vitest';
import { DECKS } from './decks';
import { PER_ROUND, QUIZ, currentRound, roundQuestions, score } from './quiz';

describe('¿Cuánto me conoces?', () => {
  it('ids únicos y 4 alternativas', () => {
    expect(new Set(QUIZ.map((q) => q.id)).size).toBe(QUIZ.length);
    for (const q of QUIZ) {
      expect(q.options).toHaveLength(4);
      expect(q.other).toContain('{n}');
    }
  });

  it('las rondas recorren el banco sin repetir y son iguales para ambos', () => {
    const rounds = Math.floor(QUIZ.length / PER_ROUND);
    const seen = new Set<string>();
    for (let r = 1; r <= rounds; r++) roundQuestions('pareja-x', r).forEach((q) => seen.add(q.id));
    expect(seen.size).toBe(rounds * PER_ROUND);
    expect(roundQuestions('pareja-x', 3)).toEqual(roundQuestions('pareja-x', 3));
    expect(roundQuestions('pareja-x', rounds + 1)).toHaveLength(PER_ROUND);
  });

  it('puntaje', () => {
    const a = { ids: [], self: [0, 1, 2, 3, 0], guess: [1, 1, 1, 1, 1] };
    const b = { ids: [], self: [1, 1, 0, 0, 1], guess: [0, 1, 2, 0, 0] };
    expect(score(a, b)).toBe(3);
    expect(score(b, a)).toBe(4);
  });

  it('elige la ronda correcta', () => {
    expect(currentRound([])).toEqual({ round: 1, status: 'jugar' });
    expect(currentRound([{ round: 1, mine: true, partner: false }])).toEqual({ round: 1, status: 'esperando' });
    expect(currentRound([{ round: 1, mine: false, partner: true }])).toEqual({ round: 1, status: 'te-espera' });
    expect(currentRound([{ round: 1, mine: true, partner: true }])).toEqual({ round: 2, status: 'jugar' });
  });
});

describe('mazos', () => {
  it('ids únicos por mazo', () => {
    for (const d of Object.values(DECKS)) expect(new Set(d.items.map((i) => i.id)).size).toBe(d.items.length);
  });
});
