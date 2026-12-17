// Flujos de vinculación: crear la pareja, unirse con el enlace y generar enlaces nuevos.
import type { Backend, Membership } from '@/backend/types';
import {
  buildInviteLink, exportKey, generateCoupleKey, generateRecoveryCode, importKey, keyCheck,
  newInviteToken, parseInvite, seal, sha256Hex, verifyKey, wrapWithCode,
} from './crypto';
import { ctx, type CoupleMeta } from './contexts';
import { keystore } from './keystore';

/** URL pública de la app (en la APK, location no sirve para compartir). */
export function appBase() {
  const pub = import.meta.env.VITE_PUBLIC_URL;
  if (pub) return pub.endsWith('/') ? pub : `${pub}/`;
  return location.href.split('#')[0];
}

export async function createCouple(backend: Backend, userId: string, name: string, meta: CoupleMeta) {
  const key = await generateCoupleKey();
  const raw = await exportKey(key);
  const id = crypto.randomUUID();
  const token = newInviteToken();
  const code = generateRecoveryCode();
  await backend.createCouple({
    id,
    inviteHash: await sha256Hex(token),
    wrapped: await wrapWithCode(key, code),
    check: await keyCheck(key, id),
    meta: await seal(key, meta, ctx.meta(id)),
    profile: await seal(key, { name }, ctx.profile(id, userId)),
  });
  await keystore.setKey(id, raw);
  await keystore.setCode(id, code);
  return { coupleId: id, code, link: buildInviteLink(appBase(), id, token, raw) };
}

export async function joinWithInvite(backend: Backend, userId: string, invitePath: string, name: string) {
  const inv = parseInvite(invitePath);
  if (!inv) throw new Error('El enlace de invitación está incompleto');
  const key = await importKey(inv.rawKey);
  await backend.joinCouple(inv.coupleId, inv.token, await seal(key, { name }, ctx.profile(inv.coupleId, userId)));
  // comprobamos que la llave del enlace es la de la pareja antes de guardarla
  const m = await backend.getMembership();
  if (!m || !(await verifyKey(key, m.couple.id, m.couple.key_check))) throw new Error('La llave del enlace no corresponde');
  await keystore.setKey(inv.coupleId, inv.rawKey);
}

/** Nuevo enlace de invitación (el token anterior deja de servir). */
export async function renewInviteLink(backend: Backend, m: Membership, key: CryptoKey) {
  const token = newInviteToken();
  await backend.renewInvite(await sha256Hex(token));
  return buildInviteLink(appBase(), m.couple.id, token, await exportKey(key));
}

/** Enlace para abrir la pareja en otro dispositivo propio (lleva la llave en el fragmento). */
export async function deviceLink(m: Membership, key: CryptoKey) {
  return `${appBase()}#/llave/${m.couple.id}.${await exportKey(key)}`;
}
export function parseDeviceLink(text: string) {
  const r = text.match(/llave\/([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})/);
  return r ? { coupleId: r[1], rawKey: r[2] } : null;
}
