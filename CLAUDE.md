# Nosotros — contexto para Claude

App para parejas (pregunta del día con revelado simultáneo y cifrado de extremo a extremo). Proyecto de portafolio del autor
(otros: Mis Lucas, Bibli, SoloTCG, Ecos de Hierro). Responde siempre en español.

## Comandos
- `npm run dev` (puerto 5190) · `npm test` · `npx tsc --noEmit -p .` · `npm run build`

## Arquitectura
- `src/lib/crypto.ts`: WebCrypto (AES-GCM, PBKDF2, enlaces de invitación). **Todo dato personal que va al servidor se sella con `seal()`** usando un contexto de `src/lib/contexts.ts`.
- `src/lib/questions.ts`: banco de preguntas y `dailyQuestion()` determinista. **Nunca reordenar ni borrar preguntas**: los ids (`q001`…) dependen de la posición y el historial guarda el id. Las nuevas van al final.
- `src/backend/`: interfaz `Backend` con dos implementaciones: `supabase.ts` (real) y `demo.ts` (localStorage + pareja simulada "Alex").
- `src/state/app.tsx`: sesión, pareja, llave y fases (`welcome` → `link` → `locked` → `home`). `src/state/answers.ts`: respuestas descifradas.
- `src/lib/couple.ts`: crear, unirse, renovar invitación y enlace de dispositivo.
- `supabase/migrations/001_nosotros.sql`: esquema + RLS + RPC. Se prueba con PGlite en `supabase/rls.test.ts`. Cambios al esquema → migración nueva `002_…` y prueba.
- Juegos: `src/lib/quiz.ts` (banco con ids fijos, rondas deterministas, puntaje), `src/lib/decks.ts` (mazos con ids fijos), páginas `Games`, `Quiz`, `Match`. Tablas `game_plays` y `swipes` (migración `002_juegos.sql`, pruebas en `supabase/juegos.test.ts`). El match usa `blindTag()` (HMAC/HKDF) de `crypto.ts`.
- Recuerdos: `src/lib/memories.ts` (fechas anuales, línea de tiempo; funciones puras con pruebas), `src/state/memories.ts` (descifrado y fotos), páginas `Memories` y `MemoryEdit`, mapa `src/components/MemoryMap.tsx` (Leaflet, carga diferida). Fotos: `compressImage` → `sealBytes` → Storage `fotos/<pareja>/<id>`.
- Push: `src/sw.ts` (service worker propio, `strategies: 'injectManifest'`), textos en `src/lib/pushText.ts`, suscripción en `src/lib/push.ts`, UI en `src/components/Notifications.tsx`. Servidor: `supabase/functions/push/index.ts` (Deno; lógica probada en Node con dependencias falsas). El servidor nunca recibe textos ni nombres.
- Eventos en vivo: una sola suscripción en `AppProvider`; las páginas usan `listen()`.
- La llave de la pareja vive solo en IndexedDB (`src/lib/keystore.ts`). Nunca enviarla al servidor ni a logs.

## Reglas
- Fechas locales `YYYY-MM-DD` con `localDay()` (`src/lib/dates.ts`); no usar `toISOString()` para días.
- Solo clave publishable/anon de Supabase en el código. Nunca `service_role`.
- Revisar la interfaz en viewport de teléfono (iPhone 13). Tema oscuro único (tokens en `src/index.css`).
- Commits a nombre del autor: `Carlos Calderón <87336607+defcarlosasnp@users.noreply.github.com>`.
- CI: `.github/workflows/web.yml` (pruebas siempre; publica en Pages solo si el repo es público).

## Estado
- Etapa 1 lista: auth correo+clave, vincular por enlace, código de recuperación, pregunta del día con revelado en vivo (broadcast de Realtime + respaldo cada 20 s), racha, días juntos, historial, ajustes, demo.
- Etapa 2 lista: ¿Cuánto me conoces? y match de películas/comida (demo incluida: Alex juega y desliza solo).
- Etapa 3 lista: recuerdos con fotos cifradas, fechas, mapa, un día como hoy, notificaciones push y recordatorio diario (pg_cron).
- Pendiente: Etapa 4 (ruleta de citas IA, Wrapped, APK).
