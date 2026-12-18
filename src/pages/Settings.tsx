import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy, Eye, KeyRound, Lock, LogOut, MonitorSmartphone, Share2, ShieldCheck, Trash2 } from 'lucide-react';
import { setMode } from '@/backend';
import { clearDemo, demoSecrets } from '@/backend/demo';
import { seal } from '@/lib/crypto';
import { ctx } from '@/lib/contexts';
import { deviceLink } from '@/lib/couple';
import { localDay, shortDay } from '@/lib/dates';
import { keystore } from '@/lib/keystore';
import { currentSubscription } from '@/lib/push';
import { copy, share } from '@/lib/share';
import { errMsg } from '@/lib/utils';
import { useApp } from '@/state/app';
import { Button, Card, Field, Input } from '@/components/ui';
import Notifications from '@/components/Notifications';

export default function Settings() {
  const { backend, membership, key, user, profiles, meta, refresh, mode, partnerId, name } = useApp();
  const couple = membership!.couple;
  const [myName, setMyName] = useState(profiles[user!.id]?.name ?? '');
  const [since, setSince] = useState(meta.since ?? '');
  const [code, setCode] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void keystore.getCode(couple.id).then((c) => setCode(c ?? (mode === 'demo' ? demoSecrets()?.code ?? null : null)));
  }, [couple.id, mode]);

  async function save() {
    if (!key || !user) return;
    setBusy(true);
    try {
      if (myName.trim() && myName.trim() !== profiles[user.id]?.name) {
        await backend.updateProfile(await seal(key, { name: myName.trim() }, ctx.profile(couple.id, user.id)));
      }
      if ((since || undefined) !== meta.since) {
        await backend.updateMeta(await seal(key, { ...meta, since: since || undefined }, ctx.meta(couple.id)));
      }
      await refresh();
      toast.success('Guardado');
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function connectDevice() {
    const link = await deviceLink(membership!, key!);
    await share('Enlace para abrir Nosotros en otro dispositivo (no lo compartas con nadie más):', link);
  }

  async function signOut() {
    if (mode === 'demo') {
      clearDemo();
      setMode('real');
    } else {
      // este dispositivo deja de recibir avisos de esta cuenta
      const sub = await currentSubscription().catch(() => null);
      if (sub) {
        await backend.deletePushSubscription(sub.endpoint).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }
      await backend.signOut();
    }
    await refresh();
  }

  async function leave() {
    setBusy(true);
    try {
      // si eres el último, borra también las fotos (Supabase no deja borrarlas desde SQL)
      if (membership!.members.length <= 1) {
        const rows = await backend.listMemories().catch(() => []);
        await backend.deletePhotos(rows.map((r) => r.photo).filter((p): p is string => Boolean(p))).catch(() => {});
      }
      const sub = await currentSubscription().catch(() => null);
      await sub?.unsubscribe().catch(() => {});
      await backend.leaveCouple();
      await keystore.forget(couple.id);
      if (mode === 'demo') setMode('real');
      await refresh();
      toast('Saliste de la pareja');
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="font-serif text-[28px]">Ajustes</h1>
      {mode === 'demo' && (
        <p className="rounded-2xl border border-gold/40 bg-gold/10 p-4 text-sm">
          Estás en la <b>demo</b>: todo se guarda solo en este navegador y {name(partnerId)} es una pareja simulada.
        </p>
      )}

      <Card className="space-y-4">
        <Field label="Tu nombre o apodo">
          <Input maxLength={30} value={myName} onChange={(e) => setMyName(e.target.value)} />
        </Field>
        <Field label="Juntos desde" hint={meta.since ? `${shortDay(meta.since)}` : 'Opcional, para contar los días juntos'}>
          <Input type="date" max={localDay()} value={since} onChange={(e) => setSince(e.target.value)} />
        </Field>
        <Button variant="soft" className="w-full" loading={busy} onClick={save}>Guardar</Button>
      </Card>

      <Notifications />

      <Card className="space-y-3">
        <p className="flex items-center gap-2 font-medium"><ShieldCheck className="size-5 text-primary" /> Privacidad</p>
        <p className="text-sm leading-relaxed text-muted">
          Sus nombres, la fecha y todas las respuestas se cifran en el teléfono con una llave que solo tienen ustedes dos (AES-256). El servidor
          guarda datos ilegibles y además se niega a entregar la respuesta de tu pareja hasta que tú respondas.
        </p>
        <Button variant="soft" className="w-full" onClick={connectDevice}><MonitorSmartphone className="size-4" /> Conectar otro dispositivo</Button>
        {code ? (
          <div className="rounded-2xl bg-surface-2 p-3">
            <p className="flex items-center gap-2 text-sm text-gold"><KeyRound className="size-4" /> Código de recuperación</p>
            <p className="mt-2 text-center font-mono tracking-wider" data-testid="settings-code">{showCode ? code : '••••-••••-••••-••••-••••'}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowCode((v) => !v)}><Eye className="size-4" /> {showCode ? 'Ocultar' : 'Mostrar'}</Button>
              <Button variant="ghost" size="sm" onClick={() => copy(code, 'Código copiado')}><Copy className="size-4" /> Copiar</Button>
            </div>
          </div>
        ) : (
          <p className="flex items-start gap-2 text-xs text-muted"><Lock className="mt-0.5 size-3.5 shrink-0" /> El código de recuperación lo tiene quien creó el espacio. Si cambias de teléfono, pídeselo o usa “Conectar otro dispositivo”.</p>
        )}
      </Card>

      <Card className="space-y-3">
        <Button variant="soft" className="w-full" onClick={signOut}><LogOut className="size-4" /> {mode === 'demo' ? 'Salir de la demo' : 'Cerrar sesión'}</Button>
        {mode === 'real' && (
          <details className="group rounded-2xl border border-danger/30 p-3">
            <summary className="cursor-pointer list-none text-sm text-danger">Salir de la pareja…</summary>
            <p className="mt-2 text-sm text-muted">Se borran tus respuestas. Si los dos salen, se borra todo. Escribe <b className="text-text">SALIR</b> para confirmar.</p>
            <Input className="mt-2" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            <Button variant="danger" className="mt-2 w-full" disabled={confirm.trim().toUpperCase() !== 'SALIR'} loading={busy} onClick={leave}>
              <Trash2 className="size-4" /> Salir de la pareja
            </Button>
          </details>
        )}
      </Card>
      <p className="flex items-center justify-center gap-1.5 pb-2 text-xs text-muted/70">
        <Share2 className="size-3" /> Nosotros · hecho con 💜 en Chile · {user?.email}
      </p>
    </div>
  );
}
