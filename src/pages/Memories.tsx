import { lazy, Suspense, useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CalendarHeart, ImageOff, MapPin, Plus, Repeat } from 'lucide-react';
import { localDay, shortDay } from '@/lib/dates';
import { byYear, timeline, upcoming, yearsAt, type Memory } from '@/lib/memories';
import { cn } from '@/lib/utils';
import { useApp } from '@/state/app';
import { useMemories, usePhoto } from '@/state/memories';
import { Spinner } from '@/components/ui';

const MemoryMap = lazy(() => import('@/components/MemoryMap'));

type Tab = 'linea' | 'fechas' | 'mapa';
const TAB_KEY = 'nosotros-tab-recuerdos';

export default function Memories() {
  const { items, loading } = useMemories();
  const nav = useNavigate();
  const [tab, setTabState] = useState<Tab>(() => (localStorage.getItem(TAB_KEY) as Tab) || 'linea');
  const setTab = (t: Tab) => {
    setTabState(t);
    localStorage.setItem(TAB_KEY, t);
  };
  const today = localDay();
  const line = timeline(items, today);
  const next = upcoming(items, today);
  const openMemory = useCallback((id: string) => nav(`/recuerdos/${id}`), [nav]);

  return (
    <div className="space-y-5">
      <h1 className="font-serif text-[28px]">Recuerdos</h1>
      <div className="grid grid-cols-3 rounded-2xl bg-surface-2 p-1 text-sm">
        {([
          ['linea', 'Línea de tiempo'],
          ['fechas', 'Fechas'],
          ['mapa', 'Mapa'],
        ] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} className={cn('h-9 rounded-xl transition', tab === t ? 'bg-soft text-text' : 'text-muted')}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid place-items-center py-16"><Spinner /></div>
      ) : tab === 'linea' ? (
        line.length === 0 ? (
          <Empty text="Guarden aquí sus momentos: la primera cita, viajes, la vez que se perdieron…" kind="recuerdo" />
        ) : (
          <div className="space-y-6" data-testid="timeline">
            {byYear(line).map(([year, list]) => (
              <section key={year}>
                <p className="mb-3 font-serif text-2xl text-muted">{year}</p>
                <ol className="relative space-y-4 border-l border-border pl-5">
                  {list.map((m) => (
                    <li key={m.id} className="relative">
                      <span className="absolute top-5 -left-[29px] grid size-[17px] place-items-center rounded-full border-2 border-bg grad" />
                      <MemoryCard m={m} />
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )
      ) : tab === 'fechas' ? (
        next.length === 0 ? (
          <Empty text="Agreguen fechas que vienen (un viaje, un concierto) o que se repiten cada año (cumpleaños)." kind="fecha" />
        ) : (
          <ul className="space-y-3" data-testid="upcoming">
            {next.map(({ m, on, days }) => (
              <li key={m.id}>
                <Link to={m.virtual ? '/ajustes' : `/recuerdos/${m.id}`} className="flex items-center gap-4 rounded-3xl border border-border bg-surface/80 p-4 transition hover:border-primary/60">
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-soft text-3xl">{m.emoji || '📅'}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{m.title}{m.yearly && yearsAt(m.date, on) > 0 && <span className="text-muted"> · {yearsAt(m.date, on)} {m.virtual ? 'años juntos' : 'años'}</span>}</p>
                    <p className="flex items-center gap-1.5 text-xs text-muted">
                      {shortDay(on)} {m.yearly && <><Repeat className="size-3" /> cada año</>}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn('font-serif text-2xl tabular leading-none', days <= 7 && 'text-primary')}>{days === 0 ? '🎉' : days}</p>
                    <p className="text-[11px] text-muted">{days === 0 ? 'hoy' : days === 1 ? 'día' : 'días'}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )
      ) : (
        <Suspense fallback={<div className="grid h-[420px] place-items-center"><Spinner /></div>}>
          <MemoryMap items={items.filter((i) => !i.virtual)} onOpen={openMemory} />
          <p className="text-center text-xs text-muted">{items.filter((i) => i.place).length} lugares · toca un pin para ver el recuerdo</p>
        </Suspense>
      )}

      <Link
        to={`/recuerdos/nuevo?tipo=${tab === 'fechas' ? 'fecha' : 'recuerdo'}`}
        aria-label={tab === 'fechas' ? 'Agregar fecha' : 'Agregar recuerdo'}
        className="fixed right-5 bottom-24 z-20 grid size-14 place-items-center rounded-full grad text-primary-fg shadow-xl shadow-primary-2/30 transition active:scale-95 md:right-[calc(50%-13rem)]"
        data-testid="add-memory"
      >
        <Plus className="size-7" />
      </Link>
    </div>
  );
}

function MemoryCard({ m }: { m: Memory }) {
  const { name } = useApp();
  const { url, failed } = usePhoto(m.photo);
  return (
    <Link to={`/recuerdos/${m.id}`} className="block overflow-hidden rounded-3xl border border-border bg-surface/80 transition hover:border-primary/60">
      {m.photo && (
        <div className="aspect-[4/3] bg-surface-2">
          {url ? <img src={url} alt="" className="size-full object-cover" /> : failed ? <div className="grid size-full place-items-center text-muted"><ImageOff /></div> : <div className="grid size-full place-items-center"><Spinner /></div>}
        </div>
      )}
      <div className="space-y-1.5 p-4">
        <p className="text-xs text-muted">{shortDay(m.date)}</p>
        <p className="font-serif text-xl leading-snug">{m.emoji && <span className="mr-1.5">{m.emoji}</span>}{m.title}</p>
        {m.place && <p className="flex items-center gap-1 text-sm text-muted"><MapPin className="size-3.5" /> {m.place.name}</p>}
        {m.note && <p className="text-[15px] leading-relaxed text-text/90">{m.note}</p>}
        {m.author && <p className="pt-1 text-[11px] text-muted/80">Agregado por {name(m.author)}</p>}
      </div>
    </Link>
  );
}

function Empty({ text, kind }: { text: string; kind: 'recuerdo' | 'fecha' }) {
  return (
    <div className="space-y-3 py-10 text-center">
      <CalendarHeart className="mx-auto size-10 text-primary" />
      <p className="mx-auto max-w-xs text-muted">{text}</p>
      <Link to={`/recuerdos/nuevo?tipo=${kind}`} className="inline-block text-primary underline">{kind === 'fecha' ? 'Agregar una fecha' : 'Agregar el primero'}</Link>
    </div>
  );
}
