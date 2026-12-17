import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { shortDay, localDay } from '@/lib/dates';
import { CATEGORY_LABEL, QUESTIONS, streak } from '@/lib/questions';
import { useApp } from '@/state/app';
import { useAnswers } from '@/state/answers';
import { Card, Input, Spinner } from '@/components/ui';

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));

export default function History() {
  const { name, user, partnerId } = useApp();
  const { days, bothDays, loading } = useAnswers();
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return days;
    return days.filter((d) => [byId.get(d.questionId)?.text, d.mine, d.partner].some((s) => s?.toLowerCase().includes(t)));
  }, [days, q]);

  const best = useMemo(() => {
    // mejor racha histórica
    let max = 0;
    for (const d of bothDays) max = Math.max(max, streak(bothDays.filter((x) => x <= d), d));
    return max;
  }, [bothDays]);

  return (
    <div className="space-y-5">
      <h1 className="font-serif text-[28px]">Lo que nos hemos dicho</h1>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat n={bothDays.length} label="preguntas juntos" />
        <Stat n={streak(bothDays, localDay())} label="racha actual" />
        <Stat n={best} label="mejor racha" />
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
        <Input className="pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en preguntas y respuestas" />
      </div>
      {loading ? (
        <div className="grid place-items-center py-10"><Spinner /></div>
      ) : list.length === 0 ? (
        <p className="py-10 text-center text-muted">{q ? 'Nada por aquí.' : 'Aún no hay respuestas. ¡Partan con la de hoy!'}</p>
      ) : (
        <ul className="space-y-3">
          {list.map((d) => {
            const question = byId.get(d.questionId);
            return (
              <li key={d.day}>
                <Card className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>{shortDay(d.day)}</span>
                    {question && <span className="rounded-full bg-soft px-2.5 py-0.5 text-primary">{CATEGORY_LABEL[question.category]}</span>}
                  </div>
                  <p className="font-serif text-lg leading-snug">{question?.text ?? 'Pregunta'}</p>
                  <Ans who={name(user?.id)} text={d.mine} />
                  <Ans who={name(partnerId)} text={d.partner} partner />
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Ans({ who, text, partner }: { who: string; text?: string; partner?: boolean }) {
  return (
    <div className={`rounded-2xl p-3 text-[15px] ${partner ? 'bg-soft/70' : 'bg-surface-2'}`}>
      <p className={`text-[11px] font-semibold uppercase tracking-wide ${partner ? 'text-primary' : 'text-muted'}`}>{who}</p>
      <p className={`mt-1 whitespace-pre-wrap leading-relaxed ${text ? '' : 'italic text-muted'}`}>{text ?? 'Sin respuesta ese día'}</p>
    </div>
  );
}

const Stat = ({ n, label }: { n: number; label: string }) => (
  <div className="rounded-2xl border border-border bg-surface/70 px-2 py-3">
    <p className="font-serif text-2xl tabular">{n}</p>
    <p className="text-[11px] text-muted">{label}</p>
  </div>
);
