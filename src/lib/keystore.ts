// La llave de la pareja se guarda solo en este dispositivo (IndexedDB).
import { del, get, set } from 'idb-keyval';

export const keystore = {
  getKey: (coupleId: string) => get<string>(`llave:${coupleId}`),
  setKey: (coupleId: string, raw: string) => set(`llave:${coupleId}`, raw),
  getCode: (coupleId: string) => get<string>(`codigo:${coupleId}`),
  setCode: (coupleId: string, code: string) => set(`codigo:${coupleId}`, code),
  async forget(coupleId: string) {
    await del(`llave:${coupleId}`);
    await del(`codigo:${coupleId}`);
  },
};

// Invitación pendiente: se guarda mientras la persona crea su cuenta o confirma el correo.
const INV = 'nosotros-invitacion';
export const pendingInvite = {
  get: () => localStorage.getItem(INV),
  set: (path: string) => localStorage.setItem(INV, path),
  clear: () => localStorage.removeItem(INV),
};
