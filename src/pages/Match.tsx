import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { ArrowLeft, Heart as HeartIcon, RotateCcw, X } from 'lucide-react';
import { blindTag, tagKey } from '@/lib/crypto';
import { DECKS, itemHue, tagText, type DeckId, type DeckItem } from '@/lib/decks';
import { cn, errMsg } from '@/lib/utils';
import { useApp } from '@/state/app';
import { Button, Card, Spinner } from '@/components/ui';

function shuffle<T>(arr: T[], seed: string) {
  const out = arr.slice();
  let s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 17);
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export default function Match() {
  const { deck: deckParam } = useParams();
  if (deckParam !== 'peliculas' && deckParam !== 'comida') return <Navigate to="/juegos" replace />;
  return <MatchDeck deckId={deckParam} />;
}

function MatchDeck({ deckId }: { deckId: DeckId }) {
  const { backend, membership, key, user, partnerId, name } = useApp();
  const couple = membership!.couple;
  const deck = DECKS[deckId];
  const partner = partnerId ? name(partnerId) : 'tu pareja';
  const [tags, setTags] = useState<Map<string, string> | null>(null); // itemId → etiqueta
  const [swiped, setSwiped] = useState<Set<string>>(new Set()); // etiquetas que ya deslicé
  const [matches, setMatches] = useState<Set<string>>(new Set()); // etiquetas en común
  const [tab, setTab] = useState<'deslizar' | 'matches'>('deslizar');
  const [celebrate, setCelebrate] = useState<DeckItem | null>(null);
  const [resetting, setResetting] = useState(false);

  // etiquetas ciegas de todo el mazo
  useEffect(() => {
    if (!key) return;
    let alive = true;
    (async () => {
      const tk = await tagKey(key);
      const m = new Map<string, string>();
      for (const it of deck.items) m.set(it.id, await blindTag(tk, tagText(deckId, it.id)));
      if (alive) setTags(m);
    })();
    return () => {
      alive = false;
    };
  }, [key, deck, deckId]);

  const load = useCallback(async () => {
    const rows = await backend.listSwipes(deckId);
    setSwiped(new Set(rows.filter((r) => r.user_id === user?.id).map((r) => r.tag)));
    const m = new Set(rows.filter((r) => r.user_id !== user?.id).map((r) => r.tag));
    setMatches(m);
    return m;
  }, [backend, deckId, user?.id]);

  useEffect(() => {
    void load();
    return backend.subscribe(couple.id, (e) => {
      if (e === `match:${deckId}`) void load().then(() => toast(`¡Nuevo match en ${deck.title.toLowerCase()}! 💞`));
    });
  }, [backend, couple.id, deckId, deck.title, load]);

  const order = useMemo(() => shuffle(deck.items, `${user?.id}:${deckId}`), [deck.items, user?.id, deckId]);
  const pending = tags ? order.filter((it) => !swiped.has(tags.get(it.id)!)) : [];
  const matched = tags ? deck.items.filter((it) => matches.has(tags.get(it.id)!)) : [];

  async function decide(item: DeckItem, liked: boolean) {
    const tag = tags!.get(item.id)!;
    setSwiped((s) => new Set(s).add(tag));
    try {
      await backend.swipe(couple.id, deckId, tag, liked);
      if (liked) {
        const m = await load();
        if (m.has(tag)) {
          setCelebrate(item);
          await backend.notify(couple.id, `match:${deckId}`);
        }
      }
    } catch (e) {
      toast.error(errMsg(e));
      setSwiped((s) => {
        const n = new Set(s);
        n.delete(tag);
        return n;
      });
    }
  }

  async function reset() {
    setResetting(true);
    try {
      await backend.resetSwipes(deckId);
      await load();
      setTab('deslizar');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-2">
        <Link to="/juegos" className="-ml-2 rounded-full p-2 text-muted hover:text-text" aria-label="Volver"><ArrowLeft className="size-5" /></Link>
        <h1 className="font-serif text-[26px]">{deck.emoji} {deck.title}</h1>
      </header>

      <div className="grid grid-cols-2 rounded-2xl bg-surface-2 p-1 text-sm">
        <button onClick={() => setTab('deslizar')} className={cn('h-9 rounded-xl transition', tab === 'deslizar' ? 'bg-soft text-text' : 'text-muted')}>
          Deslizar {tags && <span className="text-muted">· {pending.length}</span>}
        </button>
        <button onClick={() => setTab('matches')} className={cn('h-9 rounded-xl transition', tab === 'matches' ? 'bg-soft text-text' : 'text-muted')} data-testid="tab-matches">
          Matches <span className="text-primary">· {matched.length}</span>
        </button>
      </div>

      {!tags ? (
        <div className="grid place-items-center py-16"><Spinner /></div>
      ) : tab === 'deslizar' ? (
        pending.length ? (
          <>
            <Stack items={pending} onDecide={decide} />
            <p className="text-center text-xs text-muted">{partner} no verá lo que rechazas ni lo que le gusta solo a ti: solo los matches.</p>
          </>
        ) : (
          <Card className="space-y-3 py-8 text-center">
            <p className="text-4xl">🎉</p>
            <p className="font-serif text-xl">Terminaste el mazo</p>
            <p className="text-sm text-muted">Tienen {matched.length} match{matched.length === 1 ? '' : 'es'}. Si {partner} sigue deslizando, pueden aparecer más.</p>
            <Button variant="soft" size="sm" onClick={() => setTab('matches')}>Ver matches</Button>
          </Card>
        )
      ) : (
        <div className="space-y-3">
          {matched.length === 0 ? (
            <p className="py-10 text-center text-muted">Aún no coinciden en nada. ¡Sigan deslizando!</p>
          ) : (
            <ul className="space-y-2.5" data-testid="matches">
              {matched.map((it) => (
                <li key={it.id} className="flex items-center gap-3 rounded-2xl border border-border bg-surface/80 p-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl text-2xl" style={{ background: `hsl(${itemHue(it.id)} 45% 25%)` }}>{it.emoji}</span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{it.title}</p>
                    <p className="truncate text-xs text-muted">{it.meta}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {swiped.size > 0 && (
            <details className="rounded-2xl border border-border p-3 text-sm">
              <summary className="cursor-pointer text-muted">Volver a empezar este mazo…</summary>
              <p className="mt-2 text-muted">Se borran tus deslizadas y vuelves a ver todas las tarjetas. Los matches reaparecen cuando vuelvas a darles me gusta.</p>
              <Button variant="danger" size="sm" className="mt-2" loading={resetting} onClick={reset}><RotateCcw className="size-4" /> Reiniciar</Button>
            </details>
          )}
        </div>
      )}

      {celebrate && <MatchOverlay item={celebrate} partner={partner} onClose={() => setCelebrate(null)} />}
    </div>
  );
}

/** Pila de tarjetas que se arrastran a la derecha (me gusta) o a la izquierda (no). */
function Stack({ items, onDecide }: { items: DeckItem[]; onDecide: (it: DeckItem, liked: boolean) => void }) {
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0);
  const start = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const top = items[0];
  const next = items[1];

  function finish(dir: 1 | -1) {
    setLeaving(dir);
    setTimeout(() => {
      onDecide(top, dir === 1);
      setLeaving(0);
      setDx(0);
    }, 220);
  }

  const x = leaving ? leaving * 500 : dx;
  return (
    <div className="space-y-5">
      <div className="relative mx-auto h-[400px] max-w-sm select-none">
        {next && <ItemCard item={next} className="scale-[.95] opacity-60" />}
        <ItemCard
          key={top.id}
          item={top}
          className={cn('touch-none cursor-grab active:cursor-grabbing', !dragging && 'transition-transform duration-200')}
          style={{ transform: `translateX(${x}px) rotate(${x / 18}deg)` }}
          onPointerDown={(e) => {
            start.current = e.clientX;
            setDragging(true);
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => start.current != null && setDx(e.clientX - start.current)}
          onPointerUp={() => {
            start.current = null;
            setDragging(false);
            if (Math.abs(dx) > 90) finish(dx > 0 ? 1 : -1);
            else setDx(0);
          }}
          badge={x > 40 ? 'like' : x < -40 ? 'nope' : null}
        />
      </div>
      <div className="flex justify-center gap-6">
        <button aria-label="No me tinca" onClick={() => finish(-1)} className="grid size-16 place-items-center rounded-full border border-border bg-surface-2 text-muted transition hover:text-danger active:scale-95">
          <X className="size-7" />
        </button>
        <button aria-label="Me gusta" onClick={() => finish(1)} className="grid size-16 place-items-center rounded-full grad text-primary-fg shadow-lg shadow-primary-2/30 transition active:scale-95">
          <HeartIcon className="size-7 fill-current" />
        </button>
      </div>
    </div>
  );
}

function ItemCard({ item, className, style, badge, ...p }: { item: DeckItem; className?: string; style?: React.CSSProperties; badge?: 'like' | 'nope' | null } & React.HTMLAttributes<HTMLDivElement>) {
  const h = itemHue(item.id);
  return (
    <div
      {...p}
      data-testid={className?.includes('cursor-grab') ? 'swipe-card' : undefined}
      className={cn('absolute inset-0 flex flex-col justify-end overflow-hidden rounded-[28px] border border-white/10 p-6 shadow-2xl', className)}
      style={{ background: `radial-gradient(120% 80% at 30% 10%, hsl(${h} 55% 38%), hsl(${(h + 40) % 360} 45% 16%) 70%)`, ...style }}
    >
      <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[70%] text-[110px] drop-shadow-xl">{item.emoji}</span>
      {badge && (
        <span className={cn('absolute top-6 rounded-xl border-2 px-3 py-1 text-lg font-bold tracking-wider', badge === 'like' ? 'left-6 -rotate-12 border-emerald-300 text-emerald-300' : 'right-6 rotate-12 border-danger text-danger')}>
          {badge === 'like' ? 'ME TINCA' : 'NOPE'}
        </span>
      )}
      <div className="relative">
        <p className="text-xs font-medium tracking-wide text-white/70 uppercase">{item.meta}</p>
        <p className="mt-1 font-serif text-[28px] leading-tight text-white" data-testid="card-title">{item.title}</p>
        <p className="mt-1.5 text-sm text-white/80">{item.note}</p>
      </div>
    </div>
  );
}

function MatchOverlay({ item, partner, onClose }: { item: DeckItem; partner: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-bg/85 p-6 backdrop-blur-md" onClick={onClose} data-testid="match-overlay">
      <div className="reveal text-center">
        <p className="text-7xl">{item.emoji}</p>
        <p className="mt-4 font-serif text-5xl grad-text">¡Match!</p>
        <p className="mt-3 text-lg">A ti y a {partner} les tinca</p>
        <p className="font-serif text-2xl">{item.title}</p>
        <Button className="mt-6" onClick={onClose}>Seguir deslizando</Button>
      </div>
    </div>
  );
}
