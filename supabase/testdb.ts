// PGlite (Postgres en WASM) con una imitación mínima de la autenticación de Supabase.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

export const migration = (name: string) => readFileSync(fileURLToPath(new URL(`./migrations/${name}`, import.meta.url)), 'utf8');

export async function testDb(users: string[], migrations: string[]) {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `);
  for (const u of users) await db.query('insert into auth.users values ($1)', [u]);
  for (const m of migrations) {
    await db.exec(migration(m));
    await db.exec(migration(m)); // idempotente
  }
  async function as<T = Record<string, unknown>>(user: string | null, query: string, params: unknown[] = []) {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${user ?? ''}', false); set role ${user ? 'authenticated' : 'anon'};`);
    try {
      return (await db.query<T>(query, params)).rows;
    } finally {
      await db.exec('reset role;');
    }
  }
  return { db, as };
}
