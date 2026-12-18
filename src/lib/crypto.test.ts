import { describe, expect, it } from 'vitest';
import {
  buildInviteLink, exportKey, generateCoupleKey, generateRecoveryCode, importKey, keyCheck,
  normalizeCode, open, parseInvite, seal, sha256Hex, newInviteToken, unwrapWithCode, verifyKey, wrapWithCode, blindTag, tagKey,
} from './crypto';

describe('cifrado de pareja', () => {
  it('sella y abre con la misma llave y contexto', async () => {
    const k = await generateCoupleKey();
    const s = await seal(k, { texto: 'te quiero 💜' }, 'respuesta:1');
    expect(s.ct).not.toContain('quiero');
    expect(await open(k, s, 'respuesta:1')).toEqual({ texto: 'te quiero 💜' });
  });

  it('falla con otro contexto o con otra llave', async () => {
    const k = await generateCoupleKey();
    const otra = await generateCoupleKey();
    const s = await seal(k, 'hola', 'a');
    await expect(open(k, s, 'b')).rejects.toThrow(/descifrar/);
    await expect(open(otra, s, 'a')).rejects.toThrow(/descifrar/);
  });

  it('exporta e importa la llave', async () => {
    const k = await generateCoupleKey();
    const raw = await exportKey(k);
    expect(raw).toHaveLength(43);
    const k2 = await importKey(raw);
    expect(await open(k2, await seal(k, 1, 'x'), 'x')).toBe(1);
  });

  it('envuelve la llave con el código de recuperación', async () => {
    const k = await generateCoupleKey();
    const code = generateRecoveryCode();
    expect(code).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){4}$/);
    const w = await wrapWithCode(k, code, 1000);
    const escrito = code.toLowerCase().replace(/-/g, ' ').replace(/0/g, 'o');
    const k2 = await unwrapWithCode(w, escrito);
    expect(await exportKey(k2)).toBe(await exportKey(k));
    await expect(unwrapWithCode(w, generateRecoveryCode())).rejects.toThrow(/incorrecto/);
  });

  it('normaliza letras confundibles', () => {
    expect(normalizeCode('ab-cd il ou')).toBe('AB CD11 0V'.replace(/ /g, ''));
  });

  it('arma y lee el enlace de invitación', async () => {
    const k = await generateCoupleKey();
    const raw = await exportKey(k);
    const id = crypto.randomUUID();
    const token = newInviteToken();
    const link = buildInviteLink('https://x.cl/nosotros/', id, token, raw);
    expect(parseInvite(link)).toEqual({ coupleId: id, token, rawKey: raw });
    expect(parseInvite('https://x.cl/#/unirse/malo')).toBeNull();
  });

  it('verifica la llave con keyCheck', async () => {
    const k = await generateCoupleKey();
    const id = crypto.randomUUID();
    const chk = await keyCheck(k, id);
    expect(await verifyKey(k, id, chk)).toBe(true);
    expect(await verifyKey(await generateCoupleKey(), id, chk)).toBe(false);
  });

  it('sha256 en hex', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('etiquetas ciegas', () => {
  it('misma llave → misma etiqueta; otra llave u otro texto → distinta', async () => {
    const k = await generateCoupleKey();
    const k2 = await importKey(await exportKey(k));
    const t1 = await blindTag(await tagKey(k), 'peliculas:matrix');
    expect(t1).toHaveLength(32);
    expect(await blindTag(await tagKey(k2), 'peliculas:matrix')).toBe(t1);
    expect(await blindTag(await tagKey(k), 'peliculas:shrek')).not.toBe(t1);
    expect(await blindTag(await tagKey(await generateCoupleKey()), 'peliculas:matrix')).not.toBe(t1);
  });
});

describe('archivos cifrados', () => {
  it('sella y abre bytes con su contexto', async () => {
    const { sealBytes, openBytes } = await import('./crypto');
    const k = await generateCoupleKey();
    const data = new Uint8Array([1, 2, 3, 250, 0, 9]);
    const s = await sealBytes(k, data, 'foto:1');
    expect(s.length).toBe(12 + data.length + 16);
    expect(Array.from(await openBytes(k, s, 'foto:1'))).toEqual(Array.from(data));
    await expect(openBytes(k, s, 'foto:2')).rejects.toThrow(/descifrar/);
  });
});
