import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Bell, BellOff, Send } from 'lucide-react';
import { currentSubscription, isIOS, isStandalone, pushSupported, subscribe, subscriptionKeys } from '@/lib/push';
import { errMsg } from '@/lib/utils';
import { useApp } from '@/state/app';
import { Button, Card } from '@/components/ui';

type State = 'cargando' | 'no-soportado' | 'ios-instalar' | 'demo' | 'bloqueado' | 'apagado' | 'encendido';

export default function Notifications() {
  const { backend } = useApp();
  const [state, setState] = useState<State>('cargando');
  const [daily, setDaily] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!backend.pushAvailable) return setState('demo');
      if (isIOS() && !isStandalone()) return setState('ios-instalar');
      if (!pushSupported()) return setState('no-soportado');
      if (Notification.permission === 'denied') return setState('bloqueado');
      const sub = await currentSubscription();
      const saved = sub ? await backend.getPushSubscription(sub.endpoint) : null;
      if (saved) setDaily(saved.daily);
      setState(sub && saved ? 'encendido' : 'apagado');
    })().catch(() => setState('apagado'));
  }, [backend]);

  async function enable(d = daily) {
    setBusy(true);
    try {
      const sub = await subscribe(await backend.pushPublicKey());
      await backend.savePushSubscription(subscriptionKeys(sub), d);
      setState('encendido');
      toast.success('Notificaciones activadas');
    } catch (e) {
      toast.error(errMsg(e));
      if (Notification.permission === 'denied') setState('bloqueado');
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const sub = await currentSubscription();
      if (sub) {
        await backend.deletePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState('apagado');
    } finally {
      setBusy(false);
    }
  }

  async function toggleDaily(v: boolean) {
    setDaily(v);
    const sub = await currentSubscription();
    if (sub) await backend.savePushSubscription(subscriptionKeys(sub), v).catch((e) => toast.error(errMsg(e)));
  }

  async function test() {
    setBusy(true);
    try {
      const n = await backend.pushTest();
      if (!n) toast.error('No encontramos este dispositivo. Desactiva y vuelve a activar.');
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const msg: Partial<Record<State, string>> = {
    demo: 'En la demo no hay notificaciones: se activan con una cuenta real.',
    'no-soportado': 'Este navegador no permite notificaciones. Prueba con Chrome en Android o instalando la app.',
    'ios-instalar': 'En iPhone, primero instala la app: botón Compartir → “Agregar a inicio”. Después ábrela desde el ícono y activa aquí las notificaciones.',
    bloqueado: 'Bloqueaste las notificaciones para este sitio. Actívalas en los ajustes del navegador (ícono del candado → Notificaciones) y vuelve aquí.',
  };

  return (
    <Card className="space-y-3" >
      <p className="flex items-center gap-2 font-medium"><Bell className="size-5 text-primary" /> Notificaciones</p>
      {state === 'cargando' ? (
        <p className="text-sm text-muted">…</p>
      ) : msg[state] ? (
        <p className="text-sm text-muted" data-testid="push-msg">{msg[state]}</p>
      ) : state === 'apagado' ? (
        <>
          <p className="text-sm text-muted">Te avisamos cuando tu pareja responda, juegue, hagan match o agregue un recuerdo. Los avisos no llevan contenido: el texto se arma en tu teléfono.</p>
          <Button className="w-full" loading={busy} onClick={() => enable()}><Bell className="size-4" /> Activar en este dispositivo</Button>
        </>
      ) : (
        <>
          <p className="text-sm text-emerald-300">Activadas en este dispositivo ✓</p>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-4 accent-[#ff7a8a]" checked={daily} onChange={(e) => toggleDaily(e.target.checked)} /> Recordatorio a las 21:00 si no he respondido
          </label>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="soft" size="sm" onClick={test} loading={busy}><Send className="size-4" /> Probar</Button>
            <Button variant="ghost" size="sm" onClick={disable} disabled={busy}><BellOff className="size-4" /> Desactivar</Button>
          </div>
        </>
      )}
    </Card>
  );
}
