// Fase "vincular": la cuenta existe pero aún no pertenece a una pareja.
import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Copy, KeyRound, Link2, LogOut, Send, Share2 } from 'lucide-react';
import { createCouple, joinWithInvite } from '@/lib/couple';
import { parseInvite } from '@/lib/crypto';
import { localDay } from '@/lib/dates';
import { pendingInvite } from '@/lib/keystore';
import { copy, share, whatsapp } from '@/lib/share';
import { errMsg } from '@/lib/utils';
import { useApp } from '@/state/app';
import { Button, Card, Field, Heart, Input, Title } from '@/components/ui';

export default function Link() {
  const { backend, user, refresh } = useApp();
  const [invite, setInvite] = useState(() => pendingInvite.get());
  const [view, setView] = useState<'menu' | 'crear' | 'pegar'>('menu');
  const [name, setName] = useState('');
  const [since, setSince] = useState('');
  const [pasted, setPasted] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ code: string; link: string } | null>(null);
  const [saved, setSaved] = useState(false);

  async function doCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    try {
      const r = await createCouple(backend, user.id, name.trim(), since ? { since } : {});
      setCreated({ code: r.code, link: r.link });
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function doJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !invite) return;
    setBusy(true);
    try {
      await joinWithInvite(backend, user.id, invite, name.trim());
      pendingInvite.clear();
      toast.success('¡Quedaron vinculados! 💞');
      await refresh();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <div className="mb-6 flex items-center justify-between">
      <Heart className="size-9" />
      <Button variant="ghost" size="sm" onClick={() => backend.signOut().then(refresh)}>
        <LogOut className="size-4" /> Salir
      </Button>
    </div>
  );

  // ── Recién creada: mostrar enlace y código de recuperación ──
  if (created) {
    const msg = '💌 Te invito a Nosotros: una pregunta al día para los dos. Abre este enlace para unirte:';
    return (
      <Page>
        {header}
        <Title>Listo, ahora invita a tu pareja</Title>
        <p className="mt-2 text-muted">El enlace sirve una sola vez y lleva la llave que cifra sus respuestas. Mándalo por un chat privado.</p>
        <Card className="mt-5 space-y-3">
          <p className="break-all rounded-2xl bg-surface-2 p-3 font-mono text-xs text-muted" data-testid="invite-link">{created.link}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="soft" onClick={() => copy(created.link, 'Enlace copiado')}><Copy className="size-4" /> Copiar</Button>
            <Button variant="soft" onClick={() => share(msg, created.link)}><Share2 className="size-4" /> Compartir</Button>
          </div>
          <a className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#25d366]/15 text-sm font-medium text-[#5ef08f]" href={whatsapp(`${msg} ${created.link}`)} target="_blank" rel="noreferrer">
            <Send className="size-4" /> Enviar por WhatsApp
          </a>
        </Card>

        <Card className="mt-4 border-gold/40">
          <div className="flex items-center gap-2 text-gold"><KeyRound className="size-4" /> <b className="text-sm">Código de recuperación</b></div>
          <p className="mt-2 text-sm text-muted">Si cambias de teléfono, lo vas a necesitar para volver a leer sus respuestas. Nosotros no lo podemos recuperar por ti.</p>
          <p className="mt-3 select-all rounded-2xl bg-surface-2 p-3 text-center font-mono text-lg tracking-wider text-gold" data-testid="recovery-code">{created.code}</p>
          <Button variant="soft" size="sm" className="mt-2 w-full" onClick={() => copy(created.code, 'Código copiado')}><Copy className="size-4" /> Copiar código</Button>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[#ff7a8a]" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> Lo guardé en un lugar seguro
          </label>
        </Card>
        <Button className="mt-5 w-full" disabled={!saved} onClick={refresh}>Ir a la pregunta de hoy</Button>
      </Page>
    );
  }

  // ── Llegó con invitación ──
  if (invite) {
    return (
      <Page>
        {header}
        <Title>Te están esperando 💞</Title>
        <p className="mt-2 text-muted">Te invitaron a compartir una pregunta al día. Solo falta tu nombre.</p>
        <Card className="mt-6">
          <form onSubmit={doJoin} className="space-y-4">
            <Field label="¿Cómo te llamas (o cómo te dice)?">
              <Input required maxLength={30} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Cata" autoFocus />
            </Field>
            <Button type="submit" className="w-full" loading={busy}>Unirme</Button>
          </form>
        </Card>
        <Button variant="ghost" className="mt-3 w-full" onClick={() => { pendingInvite.clear(); setInvite(null); }}>No es para mí</Button>
      </Page>
    );
  }

  return (
    <Page>
      {header}
      {view === 'menu' && (
        <>
          <Title>Hola 👋 ¿Cómo partimos?</Title>
          <p className="mt-2 text-muted">Uno de los dos crea el espacio y le manda el enlace al otro.</p>
          <div className="mt-6 space-y-3">
            <button onClick={() => setView('crear')} className="w-full rounded-3xl border border-border bg-surface/80 p-5 text-left transition hover:border-primary/60">
              <p className="font-serif text-xl">Crear nuestro espacio</p>
              <p className="mt-1 text-sm text-muted">Y te damos un enlace para invitar a tu pareja.</p>
            </button>
            <button onClick={() => setView('pegar')} className="w-full rounded-3xl border border-border bg-surface/80 p-5 text-left transition hover:border-primary/60">
              <p className="flex items-center gap-2 font-serif text-xl"><Link2 className="size-5 text-primary" /> Tengo un enlace</p>
              <p className="mt-1 text-sm text-muted">Tu pareja ya creó el espacio y te mandó una invitación.</p>
            </button>
          </div>
        </>
      )}

      {view === 'crear' && (
        <>
          <Title>Nuestro espacio</Title>
          <Card className="mt-6">
            <form onSubmit={doCreate} className="space-y-4">
              <Field label="Tu nombre o apodo">
                <Input required maxLength={30} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Carlos" autoFocus />
              </Field>
              <Field label="¿Desde cuándo están juntos? (opcional)" hint="Para contar los días juntos. Se guarda cifrado.">
                <Input type="date" value={since} max={localDay()} onChange={(e) => setSince(e.target.value)} />
              </Field>
              <Button type="submit" className="w-full" loading={busy}><Check className="size-4" /> Crear</Button>
            </form>
          </Card>
          <Button variant="ghost" className="mt-3 w-full" onClick={() => setView('menu')}>Volver</Button>
        </>
      )}

      {view === 'pegar' && (
        <>
          <Title>Pega tu invitación</Title>
          <p className="mt-2 text-muted">Lo más fácil es abrir el enlace directamente desde el chat. Si no, pégalo aquí.</p>
          <Card className="mt-6 space-y-4">
            <Input value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="https://…#/unirse/…" />
            <Button
              className="w-full"
              onClick={() => {
                if (!parseInvite(pasted.trim())) return toast.error('Ese enlace no parece una invitación de Nosotros');
                pendingInvite.set(pasted.trim());
                setInvite(pasted.trim());
              }}
            >
              Continuar
            </Button>
          </Card>
          <Button variant="ghost" className="mt-3 w-full" onClick={() => setView('menu')}>Volver</Button>
        </>
      )}
    </Page>
  );
}

const Page = ({ children }: { children: React.ReactNode }) => <div className="mx-auto min-h-dvh max-w-md px-6 pt-safe pb-safe"><div className="py-6">{children}</div></div>;
