# Nosotros 💞

**Una pregunta al día para la pareja.** Cada uno responde por su lado y ninguno puede ver la respuesta del otro **hasta que ambos respondieron**. Todo va cifrado de extremo a extremo: ni el servidor puede leer lo que se dicen.

Web instalable (PWA) en español de Chile, con un **modo demo** que se prueba sin crear cuenta (una pareja simulada responde sola).

<p>
  <img src="docs/capturas/bienvenida.jpg" width="200" alt="Bienvenida">
  <img src="docs/capturas/pregunta.jpg" width="200" alt="Pregunta del día">
  <img src="docs/capturas/revelado.jpg" width="200" alt="Respuestas reveladas">
  <img src="docs/capturas/historial.jpg" width="200" alt="Historial">
</p>

## Qué hace

- **Pregunta del día**: más de 100 preguntas (para reírse, recuerdos, profundas, futuro, gustos, “¿y si…?”). Las dos personas reciben la misma, en un orden propio de cada pareja y sin repetir hasta agotar el banco.
- **Revelado simultáneo**: mientras no respondas, no puedes ver la respuesta de tu pareja (lo impone la base de datos, no solo la interfaz). Cuando responde el segundo, la respuesta aparece en vivo.
- **Racha** de días seguidos respondiendo los dos, **días juntos** e **historial** con buscador.
- **Vincularse con un enlace**: uno crea el espacio y le manda la invitación al otro por WhatsApp. El enlace sirve una sola vez.
- **¿Cuánto me conoces?**: rondas de 5 preguntas de alternativas. Cada uno responde sobre sí y adivina al otro; los resultados se revelan cuando ambos juegan y se lleva el porcentaje de quién conoce más a quién.
- **Match de películas y comida**: deslizan tarjetas por separado y solo ven lo que les gustó **a los dos**. Lo que te gusta solo a ti (o lo que rechazas) tu pareja nunca lo ve.
- **Recuerdos**: línea de tiempo con fotos, lugar y nota; **fechas** con cuenta regresiva (también anuales: cumpleaños, aniversario); **mapa** de los lugares; y “un día como hoy” en la pantalla principal.
- **Notificaciones push**: cuando tu pareja responde, juega, hacen match o agrega un recuerdo, y un recordatorio diario si no has respondido.
- **Recuperación**: código de recuperación para un teléfono nuevo, o enlace de “conectar otro dispositivo”.

## Cómo protege la privacidad

| Qué | Cómo |
| --- | --- |
| Respuestas, nombres y fecha de aniversario | AES-GCM de 256 bits con una **llave de pareja** generada en el teléfono (WebCrypto). Cada texto cifrado queda amarrado a su pareja, día y autor, así que no se puede mover ni suplantar. |
| La llave | Nunca va al servidor. Viaja dentro del enlace de invitación, en el fragmento `#…`, que el navegador no envía. |
| Recuperación | El servidor guarda la llave cifrada con una clave derivada del código de recuperación (PBKDF2-SHA256, 310 000 iteraciones). Sin el código es ilegible. |
| Invitación | El servidor guarda solo el hash SHA-256 del token y lo anula al usarse. Máximo dos personas por pareja. |
| Match | Cada ítem se guarda como una etiqueta ciega (HMAC con una llave derivada por HKDF de la llave de la pareja): el servidor no sabe qué película es. Un "me gusta" de tu pareja solo se entrega si tú también le diste "me gusta". |
| Fotos | Se comprimen y cifran en el teléfono (AES-GCM) antes de subirse a Supabase Storage; el bucket es privado y solo la pareja puede leer su carpeta. |
| Notificaciones | El servidor solo envía el tipo de evento (“respondió”, “match”). El texto con el nombre lo arma el service worker con datos guardados en el teléfono. Las llaves VAPID las genera la función la primera vez y solo el servidor puede leerlas. |
| Revelado | Políticas RLS de Postgres: la respuesta de tu pareja solo se entrega si ya existe la tuya ese mismo día. Las respuestas no se editan ni se borran desde el cliente. |

## Stack

React 19 · TypeScript · Vite · Tailwind CSS 4 · Supabase (Auth, Postgres con RLS, Realtime, Storage, Edge Functions, pg_cron) · WebCrypto · Web Push · Leaflet · PWA (Workbox) · Vitest + PGlite.

Las políticas de seguridad se prueban contra **Postgres real en WASM** ([PGlite](https://pglite.dev)), simulando usuarios de Supabase: `supabase/rls.test.ts`.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5190
npm test         # cifrado, preguntas, vinculación y reglas de la base de datos
npm run build
```

Sin variables de entorno solo funciona la demo.

## Conectar Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor**, pega y ejecuta en orden los archivos de `supabase/migrations/` (`001_nosotros.sql`, `002_juegos.sql`, `003_recuerdos_push.sql`).
3. En **Authentication → URL Configuration**, pon la URL de la web como *Site URL*.
4. **Notificaciones** (opcional): en **Edge Functions → Deploy a new function → Via editor**, crea la función `push` con el contenido de `supabase/functions/push/index.ts` y desactiva *Verify JWT* en sus ajustes (la función valida la sesión por su cuenta). Luego ejecuta `supabase/cron_recordatorio.sql` (con tu URL y clave publishable) para el recordatorio diario.
5. Copia `.env.example` a `.env.local` (o `.env.production`) con la **Project URL** y la clave **publishable** (nunca la `secret`/`service_role`).

## Hoja de ruta

- [x] **Etapa 1**: vincularse, pregunta del día cifrada con revelado en vivo, racha, historial, demo.
- [x] **Etapa 2**: “¿Cuánto me conoces?” y match de películas y comida.
- [x] **Etapa 3**: recuerdos (línea de tiempo, cuenta regresiva, mapa) y notificaciones push.
- [ ] **Etapa 4**: ruleta de citas con IA, “Wrapped” de la pareja y APK Android.

---

Hecho por [Carlos Calderón](https://defcarlosasnp.github.io/portafolio/) en Chile 🇨🇱
