// Suscripción a notificaciones push (Web Push). Funciona en Android (Chrome) y en
// iPhone solo si la app está instalada en la pantalla de inicio (iOS 16.4+).
import { set } from 'idb-keyval';
import { b64uDecode } from './crypto';

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Guarda el nombre de la pareja para el texto de las notificaciones (solo en este dispositivo). */
export const rememberPartnerName = (name: string) => set('nombre-pareja', name).catch(() => {});

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

export async function subscribe(vapidPublicKey: string) {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('No diste permiso para notificaciones. Puedes activarlo en los ajustes del navegador.');
  const reg = await navigator.serviceWorker.ready;
  const old = await reg.pushManager.getSubscription();
  if (old) await old.unsubscribe();
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uDecode(vapidPublicKey) });
}

export function subscriptionKeys(sub: PushSubscription) {
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  return { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth };
}
