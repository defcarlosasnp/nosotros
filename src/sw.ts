/// <reference lib="webworker" />
// Service worker: caché sin conexión (Workbox) + notificaciones push.
// El servidor solo manda el tipo de evento; el texto se arma aquí con el nombre de la pareja,
// que la app guarda en este dispositivo (IndexedDB), así el servidor nunca lo conoce.
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { clientsClaim } from 'workbox-core';
import { get } from 'idb-keyval';
import { pushText } from './lib/pushText';

declare const self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
self.skipWaiting();
clientsClaim();

self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let evento = 'respondio';
      try {
        evento = (event.data?.json() as { evento?: string })?.evento ?? evento;
      } catch {
        /* payload vacío */
      }
      const partner = (await get<string>('nombre-pareja').catch(() => undefined)) || 'Tu pareja';
      const { title, body, route } = pushText(evento, partner);
      await self.registration.showNotification(title, {
        body,
        icon: 'icon-192.png',
        badge: 'icon-192.png',
        tag: evento === 'match' ? `match-${Date.now()}` : evento,
        data: { route },
      });
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const route = (event.notification.data as { route?: string })?.route ?? '/';
  const url = new URL(`./#${route}`, self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const win = wins.find((w) => w.url.startsWith(self.registration.scope));
      if (win) {
        await win.focus();
        await win.navigate(url).catch(() => {});
      } else {
        await self.clients.openWindow(url);
      }
    })(),
  );
});
