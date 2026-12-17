/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL del proyecto de Supabase (opcional: sin ella solo funciona la demo). */
  readonly VITE_SUPABASE_URL?: string;
  /** Clave pública (anon / publishable) del proyecto de Supabase. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** URL pública de la web, para los enlaces de invitación que se comparten desde la APK. */
  readonly VITE_PUBLIC_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
