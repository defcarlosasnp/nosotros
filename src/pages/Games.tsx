import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { DECKS, type DeckId } from '@/lib/decks';
import { currentRound } from '@/lib/quiz';
import { useApp } from '@/state/app';
import { Card } from '@/components/ui';

interface Summary {
  quiz: ReturnType<typeof currentRound> & { played: number };
  matches: Record<DeckId, number>;
  swiped: Record<DeckId, number>;
}

export default function Games() {
  const { backend, user, partnerId, name, membership } = useApp();
  const [sum, setSum] = useState<Summary | null>(null);
  const partner = partnerId ? name(partnerId) : 'tu pareja';

  useEffect(() => {
    let alive = true;
    (async () => {
      const [rounds, pel, com] = await Promise.all([backend.gameRounds('conoces'), backend.listSwipes('peliculas'), backend.listSwipes('comida')]);
      const count = (rows: typeof pel, mine: boolean) => rows.filter((r) => (r.user_id === user?.id) === mine).length;
      if (alive)
        setSum({
          quiz: { ...currentRound(rounds), played: rounds.filter((r) => r.mine && r.partner).length },
          matches: { peliculas: count(pel, false), comida: count(com, false) },
          swiped: { peliculas: count(pel, true), comida: count(com, true) },
        });
    })().catch(() => {});
    return () => {
      alive = false;
    };
  }, [backend, user?.id]);

  const quizLabel = !sum
    ? '…'
    : sum.quiz.status === 'te-espera'
      ? `${partner} ya jugó la ronda ${sum.quiz.round}: ¡te toca!`
      : sum.quiz.status === 'esperando'
        ? `Esperando que ${partner} juegue la ronda ${sum.quiz.round}`
        : sum.quiz.played
          ? `${sum.quiz.played} ronda${sum.quiz.played === 1 ? '' : 's'} jugada${sum.quiz.played === 1 ? '' : 's'} · nueva ronda disponible`
          : 'Responde sobre ti y adivina sobre tu pareja';

  return (
    <div className="space-y-5">
      <h1 className="font-serif text-[28px]">Juegos</h1>

      <Link to="/juegos/conoces" className="block">
        <Card className="relative overflow-hidden transition hover:border-primary/60">
          <div className="pointer-events-none absolute -top-10 -right-10 size-40 rounded-full grad opacity-25 blur-3xl" />
          <div className="flex items-center gap-4">
            <span className="text-4xl">🔮</span>
            <div className="flex-1">
              <p className="font-serif text-xl">¿Cuánto me conoces?</p>
              <p className={`mt-0.5 text-sm ${sum?.quiz.status === 'te-espera' ? 'text-primary' : 'text-muted'}`} data-testid="quiz-status">{quizLabel}</p>
            </div>
            <ChevronRight className="size-5 text-muted" />
          </div>
        </Card>
      </Link>

      <div>
        <p className="mb-2 text-sm font-medium text-muted">Match: deslicen por separado y vean en qué coinciden</p>
        <div className="grid grid-cols-2 gap-3">
          {Object.values(DECKS).map((d) => (
            <Link key={d.id} to={`/juegos/match/${d.id}`}>
              <Card className="h-full p-4 transition hover:border-primary/60">
                <span className="text-3xl">{d.emoji}</span>
                <p className="mt-2 font-serif text-lg leading-tight">{d.title}</p>
                <p className="mt-1 text-xs text-muted">{d.subtitle}</p>
                {sum && (
                  <p className="mt-3 text-xs">
                    <b className="text-primary">{sum.matches[d.id]}</b> match{sum.matches[d.id] === 1 ? '' : 'es'} ·{' '}
                    <span className="text-muted">{sum.swiped[d.id]}/{d.items.length}</span>
                  </p>
                )}
              </Card>
            </Link>
          ))}
        </div>
      </div>
      {membership?.couple.invite_pending && <p className="text-center text-sm text-muted">Los juegos se ponen buenos cuando tu pareja se une 😉</p>}
    </div>
  );
}
