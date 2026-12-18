// Cifrado de extremo a extremo con WebCrypto (incluido en navegadores y en Node).
//
// - La pareja comparte una llave AES-GCM de 256 bits ("llave de la pareja") que se genera
//   en el teléfono y NUNCA se envía al servidor.
// - Viaja a tu pareja dentro del enlace de invitación, en el fragmento (#…), que los
//   navegadores no mandan al servidor.
// - Para entrar desde otro teléfono existe un código de recuperación: el servidor guarda la
//   llave cifrada con una clave derivada de ese código (PBKDF2), sin poder abrirla.

const te = new TextEncoder();
const td = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;

// ── base64url ──
export function b64uEncode(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64uDecode(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}
export const randomBytes = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));

// ── Llave de la pareja ──
export async function generateCoupleKey(): Promise<CryptoKey> {
  return subtle().generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}
export async function exportKey(key: CryptoKey): Promise<string> {
  return b64uEncode(new Uint8Array(await subtle().exportKey('raw', key)));
}
export async function importKey(raw: string): Promise<CryptoKey> {
  const bytes = b64uDecode(raw);
  if (bytes.length !== 32) throw new Error('Llave inválida');
  return subtle().importKey('raw', bytes, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
}

// ── Sellar y abrir datos ──
/** Dato cifrado: vector de inicialización + texto cifrado (base64url). */
export interface Sealed {
  iv: string;
  ct: string;
}

/**
 * Cifra cualquier valor JSON. `context` (por ejemplo "pareja:respuesta:2026-12-17") queda
 * amarrado al cifrado: un texto cifrado no se puede reutilizar en otro lugar.
 */
export async function seal(key: CryptoKey, value: unknown, context: string): Promise<Sealed> {
  const iv = randomBytes(12);
  const ct = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(context) }, key, te.encode(JSON.stringify(value)));
  return { iv: b64uEncode(iv), ct: b64uEncode(new Uint8Array(ct)) };
}

export async function open<T = unknown>(key: CryptoKey, sealed: Sealed, context: string): Promise<T> {
  try {
    const pt = await subtle().decrypt({ name: 'AES-GCM', iv: b64uDecode(sealed.iv), additionalData: te.encode(context) }, key, b64uDecode(sealed.ct));
    return JSON.parse(td.decode(pt)) as T;
  } catch {
    throw new Error('No se pudo descifrar (llave incorrecta o dato alterado)');
  }
}

// ── Código de recuperación (Crockford base32: sin letras confusas) ──
const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** 20 caracteres = 100 bits, en grupos de 4: "7K2M-Q9XA-…". */
export function generateRecoveryCode(): string {
  const bytes = randomBytes(20);
  const chars = Array.from(bytes, (b) => ALPHA[b & 31]).join('');
  return chars.match(/.{4}/g)!.join('-');
}

/** Acepta minúsculas, espacios y letras parecidas (O→0, I/L→1). */
export function normalizeCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .replace(/U/g, 'V');
}

export interface WrappedKey {
  salt: string;
  iterations: number;
  sealed: Sealed;
}

async function codeKey(code: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const base = await subtle().importKey('raw', te.encode(normalizeCode(code)), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Cifra la llave de la pareja con el código de recuperación (para guardarla en el servidor). */
export async function wrapWithCode(coupleKey: CryptoKey, code: string, iterations = 310_000): Promise<WrappedKey> {
  const salt = randomBytes(16);
  const k = await codeKey(code, salt, iterations);
  return { salt: b64uEncode(salt), iterations, sealed: await seal(k, await exportKey(coupleKey), 'nosotros:llave') };
}

export async function unwrapWithCode(w: WrappedKey, code: string): Promise<CryptoKey> {
  const k = await codeKey(code, b64uDecode(w.salt), w.iterations);
  try {
    return await importKey(await open<string>(k, w.sealed, 'nosotros:llave'));
  } catch {
    throw new Error('Código de recuperación incorrecto');
  }
}

// ── Invitación ──
export async function sha256Hex(text: string): Promise<string> {
  const h = new Uint8Array(await subtle().digest('SHA-256', te.encode(text)));
  return Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const newInviteToken = () => b64uEncode(randomBytes(18));

/** El enlace lleva todo en el fragmento (#…), que el navegador nunca envía al servidor. */
export function buildInviteLink(base: string, coupleId: string, token: string, rawKey: string) {
  return `${base}#/unirse/${coupleId}.${token}.${rawKey}`;
}

export function parseInvite(fragmentPath: string): { coupleId: string; token: string; rawKey: string } | null {
  const m = fragmentPath.match(/unirse\/([0-9a-f-]{36})\.([A-Za-z0-9_-]{16,})\.([A-Za-z0-9_-]{43})$/);
  return m ? { coupleId: m[1], token: m[2], rawKey: m[3] } : null;
}

/** Valor conocido cifrado con la llave: permite comprobar que una llave es la correcta. */
export const keyCheck = (key: CryptoKey, coupleId: string) => seal(key, 'nosotros', `pareja:${coupleId}:verificacion`);
export async function verifyKey(key: CryptoKey, coupleId: string, check: Sealed) {
  try {
    return (await open(key, check, `pareja:${coupleId}:verificacion`)) === 'nosotros';
  } catch {
    return false;
  }
}

// ── Etiquetas ciegas (para el match) ──
/**
 * Llave HMAC derivada de la llave de la pareja (HKDF), separada de la de cifrado.
 * Ambos teléfonos obtienen la misma etiqueta para un ítem; el servidor no puede calcularla.
 */
export async function tagKey(coupleKey: CryptoKey): Promise<CryptoKey> {
  const raw = await subtle().exportKey('raw', coupleKey);
  const base = await subtle().importKey('raw', raw, 'HKDF', false, ['deriveKey']);
  return subtle().deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode('nosotros:etiquetas') },
    base,
    { name: 'HMAC', hash: 'SHA-256', length: 256 },
    false,
    ['sign'],
  );
}

export async function blindTag(key: CryptoKey, text: string): Promise<string> {
  const sig = new Uint8Array(await subtle().sign('HMAC', key, te.encode(text)));
  return b64uEncode(sig.slice(0, 24)); // 192 bits, 32 caracteres
}

// ── Archivos (fotos) ──
/** Cifra bytes: resultado = IV (12 bytes) + texto cifrado. */
export async function sealBytes(key: CryptoKey, data: Uint8Array<ArrayBuffer>, context: string): Promise<Uint8Array<ArrayBuffer>> {
  const iv = randomBytes(12);
  const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(context) }, key, data));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return out;
}

export async function openBytes(key: CryptoKey, data: Uint8Array<ArrayBuffer>, context: string): Promise<Uint8Array<ArrayBuffer>> {
  try {
    return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: data.slice(0, 12), additionalData: te.encode(context) }, key, data.slice(12)));
  } catch {
    throw new Error('No se pudo descifrar el archivo');
  }
}
