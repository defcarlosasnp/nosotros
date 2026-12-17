import { useState } from 'react';
import { toast } from 'sonner';
import { Lock, MessageCircleHeart, Sparkles } from 'lucide-react';
import { cloudConfigured, setMode } from '@/backend';
import { seedDemo } from '@/backend/demo';
import { pendingInvite } from '@/lib/keystore';
import { errMsg } from '@/lib/utils';
import { useApp } from '@/state/app';
import { Button, Card, Field, Heart, Input } from '@/components/ui';

export default function Welcome() {
  const { refresh, backend } = useApp();
  const invited = Boolean(pendingInvite.get());
  const [tab, setTab] = useState<'entrar' | 'crear'>(invited ? 'crear' : 'entrar');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      setMode('real');
      if (tab === 'entrar') {
        await backend.signIn(email.trim(), password);
      } else {
        const r = await backend.signUp(email.trim(), password);
        if (r.needsConfirmation) setSent(true);
      }
      await refresh();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function demo() {
    setBusy(true);
    try {
      await seedDemo();
      setMode('demo');
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-safe pb-safe">
      <div className="flex flex-1 flex-col justify-center py-10">
        <Heart className="beat mb-6 size-14" />
        <h1 className="font-serif text-[44px] leading-[1.05]">
          Nosotros<span className="grad-text">.</span>
        </h1>
        <p className="mt-3 text-[17px] leading-relaxed text-muted">
          Una pregunta al día para conocerse más. Ninguno ve la respuesta del otro <em className="font-serif text-text">hasta que ambos responden</em>.
        </p>

        <ul className="mt-6 space-y-2.5 text-sm text-muted">
          <li className="flex items-center gap-2.5"><MessageCircleHeart className="size-4 text-primary" /> Más de 100 preguntas: risas, recuerdos, futuro</li>
          <li className="flex items-center gap-2.5"><Lock className="size-4 text-primary" /> Cifrado de extremo a extremo: ni el servidor puede leerlas</li>
          <li className="flex items-center gap-2.5"><Sparkles className="size-4 text-primary" /> Rachas, días juntos e historial de lo que se han dicho</li>
        </ul>

        {invited && (
          <div className="mt-6 rounded-2xl border border-primary/40 bg-primary/10 p-4 text-sm">
            💌 <b>Te invitaron a Nosotros.</b> Crea tu cuenta (o entra) y quedarán vinculados.
          </div>
        )}

        {cloudConfigured ? (
          <Card className="mt-6">
            {sent ? (
              <div className="space-y-2 text-center">
                <p className="font-serif text-xl">Revisa tu correo 💌</p>
                <p className="text-sm text-muted">Te enviamos un enlace para confirmar la cuenta a <b className="text-text">{email}</b>. Después vuelve aquí e inicia sesión.</p>
                <Button variant="soft" className="mt-2 w-full" onClick={() => { setSent(false); setTab('entrar'); }}>Ya confirmé</Button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div className="grid grid-cols-2 rounded-2xl bg-surface-2 p-1 text-sm">
                  {(['entrar', 'crear'] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setTab(t)} className={`h-9 rounded-xl transition ${tab === t ? 'bg-soft text-text' : 'text-muted'}`}>
                      {t === 'entrar' ? 'Iniciar sesión' : 'Crear cuenta'}
                    </button>
                  ))}
                </div>
                <Field label="Correo">
                  <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.cl" />
                </Field>
                <Field label="Contraseña">
                  <Input type="password" autoComplete={tab === 'entrar' ? 'current-password' : 'new-password'} minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" />
                </Field>
                <Button type="submit" className="w-full" loading={busy}>
                  {tab === 'entrar' ? 'Entrar' : 'Crear cuenta'}
                </Button>
              </form>
            )}
          </Card>
        ) : (
          <p className="mt-6 rounded-2xl border border-border bg-surface/60 p-4 text-sm text-muted">
            Esta copia no tiene servidor configurado, así que solo funciona la demo.
          </p>
        )}

        <Button variant="ghost" className="mt-3 w-full" onClick={demo} disabled={busy}>
          Probar la demo (con una pareja simulada)
        </Button>
      </div>
      <p className="pb-4 text-center text-xs text-muted/70">Hecho en Chile 🇨🇱 · tus respuestas solo las leen ustedes dos</p>
    </div>
  );
}
