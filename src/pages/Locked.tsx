// Fase "bloqueada": la cuenta tiene pareja, pero este dispositivo no tiene la llave.
import { useState } from 'react';
import { toast } from 'sonner';
import { KeyRound, LogOut } from 'lucide-react';
import { exportKey, unwrapWithCode } from '@/lib/crypto';
import { parseDeviceLink } from '@/lib/couple';
import { errMsg } from '@/lib/utils';
import { useApp } from '@/state/app';
import { Button, Card, Field, Input, Title } from '@/components/ui';

export default function Locked() {
  const { membership, unlock, backend, refresh } = useApp();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!membership) return;
    setBusy(true);
    try {
      const link = parseDeviceLink(code);
      const raw = link ? link.rawKey : await exportKey(await unwrapWithCode(membership.couple.wrapped_key, code));
      if (!(await unlock(raw))) throw new Error('Esa llave no corresponde a tu pareja');
      toast.success('Listo, todo vuelve a estar a la vista 💞');
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-md px-6 pt-safe pb-safe">
      <div className="flex justify-end py-4">
        <Button variant="ghost" size="sm" onClick={() => backend.signOut().then(refresh)}><LogOut className="size-4" /> Salir</Button>
      </div>
      <div className="grid size-14 place-items-center rounded-2xl bg-gold/15 text-gold"><KeyRound className="size-7" /></div>
      <Title className="mt-5">Abre su espacio en este dispositivo</Title>
      <p className="mt-2 text-muted">
        Sus respuestas están cifradas y la llave no está en este dispositivo. Escribe el <b className="text-text">código de recuperación</b>, o pega el
        enlace de <i>“Conectar otro dispositivo”</i> que aparece en Ajustes en el teléfono de cualquiera de los dos.
      </p>
      <Card className="mt-6">
        <form onSubmit={submit} className="space-y-4">
          <Field label="Código o enlace">
            <Input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autoCapitalize="characters" className="font-mono" />
          </Field>
          <Button type="submit" className="w-full" loading={busy}>Desbloquear</Button>
        </form>
      </Card>
    </div>
  );
}
