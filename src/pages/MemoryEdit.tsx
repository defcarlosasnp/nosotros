import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { ArrowLeft, Camera, Crosshair, MapPin, Search, Trash2, X } from 'lucide-react';
import { seal, sealBytes } from '@/lib/crypto';
import { ctx } from '@/lib/contexts';
import { localDay } from '@/lib/dates';
import { currentPosition, reverseName, searchPlaces } from '@/lib/geo';
import { compressImage } from '@/lib/image';
import type { MemoryBody, Place } from '@/lib/memories';
import { cn, errMsg } from '@/lib/utils';
import { useApp } from '@/state/app';
import { useMemories, usePhoto } from '@/state/memories';
import { Button, Card, Field, Input, Spinner, Textarea } from '@/components/ui';

const EMOJIS = ['💞', '☕', '🍽️', '🍷', '🎬', '🎸', '✈️', '🏖️', '🏔️', '🌋', '🏙️', '🎂', '🎁', '🐶', '🏠', '💍', '🎓', '⚽', '🎮', '📸'];

export default function MemoryEdit() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { backend, membership, key } = useApp();
  const { items, loading } = useMemories();
  const couple = membership!.couple;
  const isNew = !id || id === 'nuevo';
  const existing = isNew ? undefined : items.find((m) => m.id === id);

  const [kind, setKind] = useState<'recuerdo' | 'fecha'>(params.get('tipo') === 'fecha' ? 'fecha' : 'recuerdo');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(localDay());
  const [note, setNote] = useState('');
  const [emoji, setEmoji] = useState('💞');
  const [yearly, setYearly] = useState(false);
  const [place, setPlace] = useState<Place | undefined>();
  const [photoPath, setPhotoPath] = useState<string | null>(null); // foto ya guardada
  const [newPhoto, setNewPhoto] = useState<{ bytes: Uint8Array<ArrayBuffer>; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const loaded = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const saved = usePhoto(newPhoto ? null : photoPath);

  useEffect(() => {
    if (loaded.current || !existing) return;
    loaded.current = true;
    setKind(existing.kind);
    setTitle(existing.title);
    setDate(existing.date);
    setNote(existing.note ?? '');
    setEmoji(existing.emoji ?? '💞');
    setYearly(Boolean(existing.yearly));
    setPlace(existing.place);
    setPhotoPath(existing.photo);
  }, [existing]);

  if (!isNew && (loading || (!existing && !loaded.current))) {
    return loading ? <div className="grid place-items-center py-20"><Spinner /></div> : <p className="py-20 text-center text-muted">Ese recuerdo ya no existe. <Link className="text-primary underline" to="/recuerdos">Volver</Link></p>;
  }

  async function pickPhoto(f: File | undefined) {
    if (!f) return;
    try {
      const bytes = await compressImage(f);
      if (newPhoto) URL.revokeObjectURL(newPhoto.url);
      setNewPhoto({ bytes, url: URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })) });
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!key) return;
    setBusy(true);
    const memId = existing?.id ?? crypto.randomUUID();
    try {
      let photo = photoPath;
      const old = existing?.photo ?? null;
      if (newPhoto) {
        const photoId = crypto.randomUUID();
        photo = await backend.uploadPhoto(couple.id, photoId, await sealBytes(key, newPhoto.bytes, ctx.photo(couple.id, photoId)));
      }
      const body: MemoryBody = { kind, title: title.trim(), date, emoji, ...(note.trim() && { note: note.trim() }), ...(place && { place }), ...(kind === 'fecha' && yearly && { yearly: true }) };
      await backend.saveMemory(couple.id, memId, await seal(key, body, ctx.memory(couple.id, memId)), photo, isNew);
      if (old && old !== photo) await backend.deletePhotos([old]).catch(() => {});
      if (isNew) await backend.notify(couple.id, 'recuerdo');
      toast.success(isNew ? (kind === 'fecha' ? 'Fecha guardada 📅' : 'Recuerdo guardado 💞') : 'Cambios guardados');
      nav('/recuerdos', { replace: true });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!existing) return;
    setBusy(true);
    try {
      await backend.deleteMemory(existing.id);
      if (existing.photo) await backend.deletePhotos([existing.photo]).catch(() => {});
      toast('Eliminado');
      nav('/recuerdos', { replace: true });
    } catch (e) {
      toast.error(errMsg(e));
      setBusy(false);
    }
  }

  const preview = newPhoto?.url ?? saved.url;
  const today = localDay();

  return (
    <form onSubmit={save} className="space-y-5">
      <header className="flex items-center gap-2">
        <Link to="/recuerdos" className="-ml-2 rounded-full p-2 text-muted hover:text-text" aria-label="Volver"><ArrowLeft className="size-5" /></Link>
        <h1 className="font-serif text-[26px]">{isNew ? (kind === 'fecha' ? 'Nueva fecha' : 'Nuevo recuerdo') : 'Editar'}</h1>
      </header>

      <div className="grid grid-cols-2 rounded-2xl bg-surface-2 p-1 text-sm">
        {(['recuerdo', 'fecha'] as const).map((k) => (
          <button type="button" key={k} onClick={() => setKind(k)} className={cn('h-9 rounded-xl transition', kind === k ? 'bg-soft text-text' : 'text-muted')}>
            {k === 'recuerdo' ? 'Un recuerdo' : 'Una fecha que viene'}
          </button>
        ))}
      </div>

      {kind === 'recuerdo' && (
        <button type="button" onClick={() => fileRef.current?.click()} className="relative block aspect-[4/3] w-full overflow-hidden rounded-3xl border border-dashed border-border bg-surface-2 text-muted transition hover:border-primary/60" data-testid="photo-pick">
          {preview ? (
            <>
              <img src={preview} alt="" className="size-full object-cover" />
              <span
                role="button"
                aria-label="Quitar foto"
                onClick={(e) => { e.stopPropagation(); setNewPhoto(null); setPhotoPath(null); }}
                className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-black/60 text-white"
              >
                <X className="size-4" />
              </span>
            </>
          ) : photoPath && !saved.failed ? (
            <Spinner />
          ) : (
            <span className="flex flex-col items-center gap-2"><Camera className="size-8" /> Agregar una foto <span className="text-xs">(se cifra antes de subirse)</span></span>
          )}
        </button>
      )}
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} data-testid="photo-input" />

      <Card className="space-y-4">
        <Field label="Título">
          <Input required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'fecha' ? 'Ej: Viaje al sur, cumpleaños…' : 'Ej: Nuestra primera cita'} />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {EMOJIS.map((em) => (
            <button type="button" key={em} onClick={() => setEmoji(em)} className={cn('grid size-10 place-items-center rounded-xl text-xl transition', emoji === em ? 'bg-soft ring-2 ring-primary' : 'bg-surface-2 hover:bg-soft')}>
              {em}
            </button>
          ))}
        </div>
        <Field label="Fecha" hint={kind === 'recuerdo' && date > today ? 'Ojo: esa fecha aún no llega. ¿Quizás es una "fecha que viene"?' : undefined}>
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        {kind === 'fecha' && (
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-4 accent-[#ff7a8a]" checked={yearly} onChange={(e) => setYearly(e.target.checked)} /> Se repite cada año (cumpleaños, aniversarios)
          </label>
        )}
        <Field label="Nota (opcional)">
          <Textarea rows={3} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} placeholder="¿Qué pasó? ¿Qué no quieren olvidar?" />
        </Field>
        <PlacePicker value={place} onChange={setPlace} />
      </Card>

      <Button type="submit" className="w-full" loading={busy} disabled={!title.trim()}>Guardar</Button>
      {!isNew && (
        confirmDel ? (
          <div className="flex gap-2">
            <Button type="button" variant="danger" className="flex-1" loading={busy} onClick={remove}><Trash2 className="size-4" /> Sí, eliminar</Button>
            <Button type="button" variant="soft" className="flex-1" onClick={() => setConfirmDel(false)}>Cancelar</Button>
          </div>
        ) : (
          <Button type="button" variant="ghost" className="w-full text-danger" onClick={() => setConfirmDel(true)}><Trash2 className="size-4" /> Eliminar</Button>
        )
      )}
      <div className="h-4" />
    </form>
  );
}

function PlacePicker({ value, onChange }: { value?: Place; onChange: (p?: Place) => void }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (q.trim().length < 3) return setResults([]);
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        setResults(await searchPlaces(q.trim(), ctrl.signal));
      } catch {
        /* sin red o cancelado */
      } finally {
        setSearching(false);
      }
    }, 500);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  async function here() {
    setLocating(true);
    try {
      const pos = await currentPosition();
      onChange({ ...pos, name: await reverseName(pos.lat, pos.lng) });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLocating(false);
    }
  }

  if (value)
    return (
      <div className="space-y-1.5">
        <span className="text-sm font-medium text-muted">Lugar</span>
        <div className="flex items-center gap-2 rounded-2xl bg-surface-2 p-3 text-sm">
          <MapPin className="size-4 shrink-0 text-primary" />
          <span className="flex-1">{value.name}</span>
          <button type="button" aria-label="Quitar lugar" onClick={() => onChange(undefined)} className="text-muted hover:text-text"><X className="size-4" /></button>
        </div>
      </div>
    );

  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium text-muted">Lugar (opcional, para el mapa)</span>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <Input className="pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar: Cerro Alegre, Valparaíso" />
        </div>
        <Button type="button" variant="soft" size="icon" className="size-12" onClick={here} loading={locating} aria-label="Usar mi ubicación">
          {!locating && <Crosshair className="size-5" />}
        </Button>
      </div>
      {searching && <p className="text-xs text-muted">Buscando…</p>}
      {results.length > 0 && (
        <ul className="overflow-hidden rounded-2xl border border-border">
          {results.map((r, i) => (
            <li key={i}>
              <button type="button" onClick={() => { onChange(r); setQ(''); setResults([]); }} className="flex w-full items-center gap-2 bg-surface-2 px-3 py-2.5 text-left text-sm hover:bg-soft">
                <MapPin className="size-3.5 shrink-0 text-muted" /> {r.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-muted/80">La búsqueda usa OpenStreetMap (solo se envía lo que escribes). El lugar elegido se guarda cifrado.</p>
    </div>
  );
}
