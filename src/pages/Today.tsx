import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Bell, Flame, HeartHandshake, Lock, Send, UserPlus } from 'lucide-react';
import { seal } from '@/lib/crypto';
import { ctx } from '@/lib/contexts';
import { renewInviteLink } from '@/lib/couple';
import { localDay, prettyDay } from '@/lib/dates';
import { CATEGORY_LABEL, dailyQuestion, daysTogether, streak } from '@/lib/questions';
import { share } from '@/lib/share';
import { errMsg } from '@/lib/utils';
import { useApp } from '@/state/app';
import { useAnswers } from '@/state/answers';
import { useMemories } from '@/state/memories';
import { countdownLabel, onThisDay, upcoming, yearsAt } from '@/lib/memories';
import { Link } from 'react-router';
import { Button, Card, Spinner, Textarea } from '@/components/ui';

const MAX = 500;

export default function Today() {
  const { backend, membership, key, user, partnerId, meta, name, listen } = useApp();
  const { days, bothDays, loading, reload } = useAnswers();
  const memories = useMemories();
  const [today, setToday] = useState(localDay());
  const [partnerDone, setPartnerDone] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const couple = membership!.couple;
  const question = useMemo(() => dailyQuestion(couple.id, couple.started_on, today), [couple.id, couple.started_on, today]);
  const entry = days.find((d) => d.day === today);
  const partnerName = partnerId ? name(partnerId) : 'tu pareja';

  const check = useCallback(async () => {
    const d = localDay();
    setToday(d);
    try {
      setPartnerDone(await backend.partnerAnswered(d));
    } catch {
      /* sin red: se reintenta luego */
    }
    await reload();
  }, [backend, reload]);

  // Avisos en vivo + revisión al volver a la app + respaldo cada 20 s mientras se espera
  useEffect(() => {
    void check();
    const unsub = listen((event) => {
      if (event === 'respondio') {
        void check();
      } else if (event === 'recordatorio') {
        toast(`${partnerName} te recuerda la pregunta de hoy 💌`);
      }
    });
    const onVis = () => document.visibilityState === 'visible' && void check();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      unsub();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [listen, check, partnerName]);

  const waiting = Boolean(entry?.mine) && !entry?.partner;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => void check(), 20_000);
    return () => clearInterval(t);
  }, [waiting, check]);

  async function submit() {
    if (!key || !user || !text.trim()) return;
    setBusy(true);
    try {
      const body = await seal(key, { text: text.trim() }, ctx.answer(couple.id, today, user.id));
      await backend.submitAnswer(couple.id, today, question.id, body);
      await backend.notify(couple.id, 'respondio');
      setText('');
      await check();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  async function nudge() {
    await backend.notify(couple.id, 'recordatorio');
    await share(`💌 Ya respondí la pregunta de hoy en Nosotros. ¡Te toca!`);
  }

  async function invite() {
    try {
      const link = await renewInviteLink(backend, membership!, key!);
      await share('💌 Te invito a Nosotros: una pregunta al día para los dos.', link);
    } catch (e) {
      toast.error(errMsg(e));
    }
  }

  const together = meta.since ? daysTogether(meta.since, today) : null;
  const racha = streak(bothDays, today);

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted first-letter:uppercase">{prettyDay(today)}</p>
          <h1 className="font-serif text-[26px] leading-tight">
            {name(user?.id)} <span className="grad-text">&</span> {partnerId ? name(partnerId) : '…'}
          </h1>
        </div>
        <div className="flex gap-2 text-sm">
          {together !== null && (
            <span className="flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5" title="Días juntos">
              <HeartHandshake className="size-4 text-primary" /> <b className="tabular">{together.toLocaleString('es-CL')}</b>
            </span>
          )}
          <span className="flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5" title="Racha: días seguidos respondiendo los dos" data-testid="streak">
            <Flame className={`size-4 ${racha ? 'text-gold' : 'text-muted'}`} /> <b className="tabular">{racha}</b>
          </span>
        </div>
      </header>

      <MemoryStrip items={memories.items} today={today} />

      {couple.invite_pending && (
        <Card className="flex items-center gap-4 border-primary/40">
          <UserPlus className="size-8 shrink-0 text-primary" />
          <div className="flex-1 text-sm">
            <p className="font-medium">Falta tu pareja</p>
            <p className="text-muted">Mándale la invitación. Puedes ir respondiendo igual.</p>
          </div>
          <Button size="sm" onClick={invite}>Invitar</Button>
        </Card>
      )}

      <Card className="relative overflow-hidden p-6">
        <div className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full grad opacity-20 blur-3xl" />
        <span className="inline-block rounded-full bg-soft px-3 py-1 text-xs font-medium text-primary">{CATEGORY_LABEL[question.category]}</span>
        <p className="mt-4 font-serif text-[25px] leading-snug" data-testid="question">{question.text}</p>
      </Card>

      {loading ? (
        <div className="grid place-items-center py-10"><Spinner /></div>
      ) : !entry?.mine ? (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm text-muted" data-testid="partner-status">
            {partnerDone ? <>👀 <b className="text-text">{partnerName}</b> ya respondió y te está esperando</> : couple.invite_pending ? <>Responde tú primero</> : <>{partnerName} aún no responde</>}
          </p>
          <Textarea rows={5} maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe con calma, con el corazón…" aria-label="Tu respuesta" />
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-xs text-muted"><Lock className="size-3.5" /> Se cifra en tu teléfono y se revela cuando respondan los dos</p>
            <span className="text-xs tabular text-muted">{text.length}/{MAX}</span>
          </div>
          <Button className="w-full" onClick={submit} loading={busy} disabled={!text.trim()}>
            <Send className="size-4" /> Responder
          </Button>
        </div>
      ) : entry.partner ? (
        <div className="space-y-3" data-testid="revealed">
          <AnswerCard who={name(user?.id)} text={entry.mine} mine delay={0} />
          <AnswerCard who={name(partnerId)} text={entry.partner} delay={250} />
          <p className="pt-2 text-center text-sm text-muted">Mañana hay otra pregunta. {racha > 1 && <>Llevan <b className="text-gold">{racha} días</b> seguidos 🔥</>}</p>
        </div>
      ) : (
        <div className="space-y-3">
          <AnswerCard who={name(user?.id)} text={entry.mine} mine delay={0} />
          <Card className="flex flex-col items-center gap-3 py-8 text-center" >
            <div className="dots flex gap-1.5 text-3xl text-primary"><span>•</span><span>•</span><span>•</span></div>
            <p className="font-serif text-xl" data-testid="waiting">Esperando a {partnerName}</p>
            <p className="max-w-xs text-sm text-muted">Su respuesta aparecerá aquí apenas responda. Mientras tanto, nadie puede ver la tuya.</p>
            {!couple.invite_pending && (
              <Button variant="soft" size="sm" onClick={nudge}><Bell className="size-4" /> Recordarle</Button>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

function AnswerCard({ who, text, mine, delay }: { who: string; text: string; mine?: boolean; delay: number }) {
  return (
    <div className={`reveal rounded-3xl border p-5 ${mine ? 'border-border bg-surface/80' : 'border-primary/40 bg-soft/70'}`} style={{ animationDelay: `${delay}ms` }}>
      <p className={`text-xs font-semibold tracking-wide uppercase ${mine ? 'text-muted' : 'text-primary'}`}>{who}</p>
      <p className="mt-2 whitespace-pre-wrap text-[16px] leading-relaxed">{text}</p>
    </div>
  );
}

function MemoryStrip({ items, today }: { items: ReturnType<typeof useMemories>['items']; today: string }) {
  const next = upcoming(items, today)[0];
  const past = onThisDay(items, today);
  if (!next && !past.length) return null;
  return (
    <div className="space-y-2">
      {past.map((m) => (
        <Link key={m.id} to={`/recuerdos/${m.id}`} className="flex items-center gap-3 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm" data-testid="on-this-day">
          <span className="text-2xl">{m.emoji || '📸'}</span>
          <span className="flex-1">
            <b className="text-gold">Un día como hoy</b>, hace {yearsAt(m.date, today)} año{yearsAt(m.date, today) === 1 ? '' : 's'}: {m.title}
          </span>
        </Link>
      ))}
      {next && (
        <Link to="/recuerdos" className="flex items-center gap-3 rounded-2xl border border-border bg-surface/70 px-4 py-3 text-sm" data-testid="next-date">
          <span className="text-2xl">{next.m.emoji || '📅'}</span>
          <span className="flex-1 truncate">{next.m.title}</span>
          <span className={next.days <= 7 ? 'font-medium text-primary' : 'text-muted'}>{countdownLabel(next.days)}</span>
        </Link>
      )}
    </div>
  );
}
