// Tipos mínimos para que TypeScript del proyecto (Node) acepte los imports de Deno.
declare module 'jsr:@supabase/supabase-js@2' {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  export const createClient: (...args: any[]) => any;
}
declare module 'npm:web-push@3.6.7' {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const webpush: any;
  export default webpush;
}
