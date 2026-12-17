import { useCallback, useEffect, useState } from 'react';
import { open } from '@/lib/crypto';
import { ctx, type AnswerBody } from '@/lib/contexts';
import { useApp } from './app';

export interface DayEntry {
  day: string;
  questionId: string;
  mine?: string;
  partner?: string;
  mineAt?: string;
  partnerAt?: string;
}

/** Respuestas descifradas, agrupadas por día (más reciente primero). */
export function useAnswers() {
  const { backend, membership, key, user } = useApp();
  const [days, setDays] = useState<DayEntry[]>([]);
  const [bothDays, setBothDays] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!membership || !key || !user) return;
    try {
      const [rows, both] = await Promise.all([backend.listAnswers(), backend.bothAnsweredDays()]);
      const map = new Map<string, DayEntry>();
      for (const r of rows) {
        const e = map.get(r.day) ?? { day: r.day, questionId: r.question_id };
        let text: string;
        try {
          text = (await open<AnswerBody>(key, r.body, ctx.answer(membership.couple.id, r.day, r.user_id))).text;
        } catch {
          text = '🔒 (no se pudo descifrar esta respuesta)';
        }
        if (r.user_id === user.id) {
          e.mine = text;
          e.mineAt = r.created_at;
        } else {
          e.partner = text;
          e.partnerAt = r.created_at;
        }
        map.set(r.day, e);
      }
      setDays([...map.values()].sort((a, b) => b.day.localeCompare(a.day)));
      setBothDays(both);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [backend, membership, key, user]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { days, bothDays, loading, error, reload };
}
