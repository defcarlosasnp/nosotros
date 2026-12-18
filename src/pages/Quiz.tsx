import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ArrowLeft, Check, X } from 'lucide-react';
import { open, seal } from '@/lib/crypto';
import { ctx } from '@/lib/contexts';
import { currentRound, quizById, roundQuestions, score, PER_ROUND, type QuizPlay, type QuizQuestion } from '@/lib/quiz';
import { errMsg, cn } from '@/lib/utils';
import { useApp } from '@/state/app';
import { Button, Card, Spinner } from '@/components/ui';

interface RoundData {
  round: number;
  mine?: QuizPlay;
  partner?: QuizPlay;
}

export default function Quiz() {
  const { backend, membership, key, user, partnerId, name } = useApp();
  const couple = membership!.couple;
  const partner = partnerId ? name(partnerId) : 'tu pareja';
  const [rounds, setRounds] = useState<RoundData[]>([]);
  const [cur, setCur] = useState<ReturnType<typeof currentRound> | null>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<number | null>(null);
  const [started, setStarted] = useState(false);

  const load = useCallback(async () => {
    if (!key || !user) return;
    const [states, plays] = await Promise.all([backend.gameRounds('conoces'), backend.listPlays('conoces')]);
    const map = new Map<number, RoundData>();
    for (const p of plays) {
      try {
        const body = await open<QuizPlay>(key, p.body, ctx.play(couple.id, 'conoces', p.round, p.user_id));
        const r = map.get(p.round) ?? { round: p.round };
        if (p.user_id === user.id) r.mine = body;
        else r.partner = body;
        map.set(p.round, r);
      } catch {
        /* jugada ilegible */
      }
    }
    setRounds([...map.values()].sort((a, b) => b.round - a.round));
    setCur(currentRound(states));
  }, [backend, key, user, couple.id]);

  useEffect(() => {
    void load();
    const unsub = backend.subscribe(couple.id, (e) => e === 'jugo' && void load());
    return unsub;
  }, [backend, couple.id, load]);

  const questions = useMemo(() => (cur ? roundQuestions(couple.id, cur.round) : []), [couple.id, cur]);
  const done = rounds.filter((r) => r.mine && r.partner);
  const totals = done.reduce(
    (t, r) => ({ me: t.me + score(r.mine!, r.partner!), them: t.them + score(r.partner!, r.mine!), n: t.n + PER_ROUND }),
    { me: 0, them: 0, n: 0 },
  );
  const last = done[0];
  const viewing = shown != null ? done.find((r) => r.round === shown) : last;

  async function choose(i: number) {
    const next = [...answers, i];
    setAnswers(next);
    if (next.length < PER_ROUND * 2) {
      setStep(next.length);
      return;
    }
    if (!key || !user || !cur) return;
    setBusy(true);
    try {
      const play: QuizPlay = { ids: questions.map((q) => q.id), self: next.slice(0, PER_ROUND), guess: next.slice(PER_ROUND) };
      await backend.submitPlay(couple.id, 'conoces', cur.round, await seal(key, play, ctx.play(couple.id, 'conoces', cur.round, user.id)));
      await backend.notify(couple.id, 'jugo');
      setAnswers([]);
      setStep(0);
      setShown(null);
      setStarted(false);
      await load();
    } catch (e) {
      toast.error(errMsg(e));
      setAnswers([]);
      setStep(0);
    } finally {
      setBusy(false);
    }
  }

  // con una ronda nueva disponible, primero se muestra el resultado anterior y un botón para empezar
  const offerNew = cur?.status === 'jugar' && done.length > 0 && !started;
  const playing = cur && cur.status !== 'esperando' && !offerNew;
  const aboutMe = step < PER_ROUND;
  const q = questions[step % PER_ROUND];

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-2">
        <Link to="/juegos" className="-ml-2 rounded-full p-2 text-muted hover:text-text" aria-label="Volver"><ArrowLeft className="size-5" /></Link>
        <h1 className="font-serif text-[26px]">¿Cuánto me conoces?</h1>
      </header>

      {totals.n > 0 && (
        <div className="grid grid-cols-2 gap-3 text-center" data-testid="quiz-totals">
          <Meter label={`Tú conoces a ${partner}`} value={totals.me} total={totals.n} />
          <Meter label={`${partner} te conoce`} value={totals.them} total={totals.n} />
        </div>
      )}

      {!cur ? (
        <div className="grid place-items-center py-10"><Spinner /></div>
      ) : offerNew ? (
        <Card className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">Ronda {cur.round}: 5 preguntas nuevas</p>
          <Button size="sm" onClick={() => setStarted(true)} data-testid="quiz-new">Jugar</Button>
        </Card>
      ) : playing ? (
        <Card className="space-y-5 p-6" >
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Ronda {cur.round} · {aboutMe ? 'Sobre ti' : `Sobre ${partner}`}</span>
            <span className="tabular">{step + 1}/{PER_ROUND * 2}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full grad transition-all" style={{ width: `${(step / (PER_ROUND * 2)) * 100}%` }} />
          </div>
          {step === 0 && cur.status === 'te-espera' && <p className="text-sm text-primary">{partner} ya jugó esta ronda. ¡Te toca!</p>}
          {step === PER_ROUND && <p className="rounded-2xl bg-soft p-3 text-sm">Ahora adivina: ¿qué respondió <b>{partner}</b> sobre sí?</p>}
          <p className="font-serif text-[23px] leading-snug" data-testid="quiz-question">{aboutMe ? q.self : q.other.replace('{n}', partner)}</p>
          <div className="grid gap-2.5">
            {q.options.map((o, i) => (
              <button
                key={o}
                disabled={busy}
                onClick={() => choose(i)}
                className="rounded-2xl border border-border bg-surface-2 px-4 py-3.5 text-left text-[15px] transition hover:border-primary/60 active:scale-[.99] disabled:opacity-50"
              >
                {o}
              </button>
            ))}
          </div>
          {step > 0 && !busy && (
            <button className="text-sm text-muted underline" onClick={() => { setAnswers(answers.slice(0, -1)); setStep(step - 1); }}>Volver a la anterior</button>
          )}
        </Card>
      ) : (
        <Card className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="dots flex gap-1.5 text-3xl text-primary"><span>•</span><span>•</span><span>•</span></div>
          <p className="font-serif text-xl" data-testid="quiz-waiting">Esperando a {partner}</p>
          <p className="max-w-xs text-sm text-muted">Cuando juegue la ronda {cur.round} verán quién acertó más.</p>
        </Card>
      )}

      {viewing && <RoundResult r={viewing} me={name(user?.id)} partner={partner} />}

      {done.length > 1 && (
        <div>
          <p className="mb-2 text-sm font-medium text-muted">Rondas anteriores</p>
          <div className="flex flex-wrap gap-2">
            {done.map((r) => (
              <button key={r.round} onClick={() => setShown(r.round)} className={cn('rounded-full border px-3 py-1.5 text-sm', viewing?.round === r.round ? 'border-primary text-primary' : 'border-border text-muted')}>
                Ronda {r.round} · {score(r.mine!, r.partner!)}–{score(r.partner!, r.mine!)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Meter({ label, value, total }: { label: string; value: number; total: number }) {
  const pct = Math.round((value / total) * 100);
  return (
    <div className="rounded-2xl border border-border bg-surface/70 p-3">
      <p className="font-serif text-3xl tabular">{pct}%</p>
      <p className="mt-0.5 text-[11px] leading-tight text-muted">{label}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full grad" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

function RoundResult({ r, me, partner }: { r: RoundData; me: string; partner: string }) {
  const mine = r.mine!;
  const theirs = r.partner!;
  const qs = mine.ids.map((id) => quizById(id)).filter(Boolean) as QuizQuestion[];
  const a = score(mine, theirs);
  const b = score(theirs, mine);
  return (
    <div className="space-y-3" data-testid="quiz-result">
      <div className="flex items-baseline justify-between">
        <p className="font-serif text-xl">Ronda {r.round}</p>
        <p className="text-sm text-muted">
          {a > b ? '¡Ganaste! 🏆' : a < b ? `Ganó ${partner} 🏆` : 'Empate 🤝'} · <b className="text-text">{a}</b> a <b className="text-text">{b}</b>
        </p>
      </div>
      {qs.map((q, i) => (
        <Card key={q.id} className="reveal space-y-2.5 p-4" >
          <p className="font-serif text-[17px] leading-snug">{q.self}</p>
          <Row who={partner} answer={q.options[theirs.self[i]]} guess={q.options[mine.guess[i]]} ok={mine.guess[i] === theirs.self[i]} guesser="Tú" />
          <Row who={me} answer={q.options[mine.self[i]]} guess={q.options[theirs.guess[i]]} ok={theirs.guess[i] === mine.self[i]} guesser={partner} />
        </Card>
      ))}
    </div>
  );
}

function Row({ who, answer, guess, ok, guesser }: { who: string; answer: string; guess: string; ok: boolean; guesser: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-surface-2 p-3 text-sm">
      <span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full', ok ? 'bg-emerald-400/20 text-emerald-300' : 'bg-danger/15 text-danger')}>
        {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}
      </span>
      <div>
        <p><span className="text-muted">{who}:</span> {answer}</p>
        {!ok && <p className="text-xs text-muted">{guesser} creía: {guess}</p>}
      </div>
    </div>
  );
}
