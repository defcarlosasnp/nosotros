// Flujo completo con un servidor falso que imita las reglas de la base de datos.
import { describe, expect, it, vi } from 'vitest';
import type { AnswerRow, Backend, CoupleRow, CreateCoupleInput, MemberRow } from '@/backend/types';
import { exportKey, open, seal, sha256Hex, unwrapWithCode, verifyKey, type Sealed } from './crypto';
import { ctx } from './contexts';

const store = new Map<string, string>();
vi.mock('./keystore', () => ({
  keystore: {
    getKey: async (id: string) => store.get(`k:${id}`),
    setKey: async (id: string, raw: string) => void store.set(`k:${id}`, raw),
    getCode: async (id: string) => store.get(`c:${id}`),
    setCode: async (id: string, c: string) => void store.set(`c:${id}`, c),
  },
}));
vi.stubGlobal('location', { href: 'https://ejemplo.cl/nosotros/#/' });

const { createCouple, joinWithInvite, renewInviteLink } = await import('./couple');

function fakeServer() {
  let couple: (CoupleRow & { invite_hash: string | null }) | null = null;
  const members: MemberRow[] = [];
  const answers: (AnswerRow & { couple_id: string })[] = [];
  const as = (uid: string): Backend =>
    ({
      async getMembership() {
        if (!couple || !members.some((m) => m.user_id === uid)) return null;
        return { couple: { ...couple, invite_pending: members.length < 2 }, members };
      },
      async createCouple(i: CreateCoupleInput) {
        couple = { id: i.id, started_on: '2026-01-01', invite_pending: true, invite_hash: i.inviteHash, wrapped_key: i.wrapped, key_check: i.check, meta: i.meta };
        members.push({ user_id: uid, joined_at: '', profile: i.profile });
      },
      async joinCouple(id: string, token: string, profile: Sealed) {
        if (!couple || couple.id !== id || couple.invite_hash !== (await sha256Hex(token))) throw new Error('La invitación no es válida o ya se usó');
        members.push({ user_id: uid, joined_at: '', profile });
        couple.invite_hash = null;
      },
      async renewInvite(h: string) {
        couple!.invite_hash = h;
      },
      async submitAnswer(cid: string, day: string, qid: string, body: Sealed) {
        answers.push({ couple_id: cid, user_id: uid, day, question_id: qid, body, created_at: '' });
      },
      async listAnswers() {
        return answers.filter((a) => a.user_id === uid || answers.some((b) => b.user_id === uid && b.day === a.day));
      },
    }) as unknown as Backend;
  return { as, raw: () => ({ couple, members, answers }) };
}

describe('vincular pareja', () => {
  it('crear → unirse → responder → recuperar en otro teléfono', async () => {
    const srv = fakeServer();
    const { coupleId, code, link } = await createCouple(srv.as('ana'), 'ana', 'Ana', { since: '2022-02-14' });
    expect(link.startsWith('https://ejemplo.cl/nosotros/#/unirse/')).toBe(true);
    const keyAna = store.get(`k:${coupleId}`)!;

    // el servidor no tiene nada legible
    const dump = JSON.stringify(srv.raw());
    expect(dump).not.toContain('Ana');
    expect(dump).not.toContain('2022-02-14');
    expect(dump).not.toContain(keyAna);

    // Beto se une con el enlace (la parte después de # es lo que ve el router)
    store.clear();
    await joinWithInvite(srv.as('beto'), 'beto', link.split('#')[1], 'Beto');
    expect(store.get(`k:${coupleId}`)).toBe(keyAna);
    await expect(joinWithInvite(srv.as('intruso'), 'intruso', link.split('#')[1], 'X')).rejects.toThrow(/no es válida/);

    // Ana pierde el teléfono y recupera la llave con el código
    const m = await srv.as('ana').getMembership();
    const recovered = await unwrapWithCode(m!.couple.wrapped_key, code.toLowerCase());
    expect(await exportKey(recovered)).toBe(keyAna);
    expect(await verifyKey(recovered, coupleId, m!.couple.key_check)).toBe(true);
    const beto = await open<{ name: string }>(recovered, m!.members[1].profile!, ctx.profile(coupleId, 'beto'));
    expect(beto.name).toBe('Beto');

    // una respuesta no se puede hacer pasar por la del otro
    const body = await seal(recovered, { text: 'hola' }, ctx.answer(coupleId, '2026-12-17', 'ana'));
    await expect(open(recovered, body, ctx.answer(coupleId, '2026-12-17', 'beto'))).rejects.toThrow();
  });

  it('renovar invitación invalida la anterior', async () => {
    const srv = fakeServer();
    const { link } = await createCouple(srv.as('ana'), 'ana', 'Ana', {});
    const m = (await srv.as('ana').getMembership())!;
    const { importKey } = await import('./crypto');
    const fresh = await renewInviteLink(srv.as('ana'), m, await importKey(store.get(`k:${m.couple.id}`)!));
    await expect(joinWithInvite(srv.as('beto'), 'beto', link.split('#')[1], 'B')).rejects.toThrow(/no es válida/);
    await joinWithInvite(srv.as('beto'), 'beto', fresh.split('#')[1], 'B');
  });
});
