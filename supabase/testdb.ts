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
    create role service_role bypassrls;
    grant usage on schema public to service_role;
    -- imitación mínima de Supabase Storage
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean);
    create table storage.objects (id serial primary key, bucket_id text, name text, owner uuid default auth.uid());
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    grant usage on schema storage to authenticated, service_role;
    grant select, insert, delete on storage.objects to authenticated;
    grant usage on sequence storage.objects_id_seq to authenticated;
  `);
  for (const u of users) await db.query('insert into auth.users values ($1)', [u]);
  for (const m of migrations) {
    await db.exec(migration(m));
    await db.exec(migration(m)); // idempotente
  }
  async function as<T = Record<string, unknown>>(user: string | null, query: string, params: unknown[] = []) {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${user && user !== 'service' ? user : ''}', false); set role ${user === 'service' ? 'service_role' : user ? 'authenticated' : 'anon'};`);
    try {
      return (await db.query<T>(query, params)).rows;
    } finally {
      await db.exec('reset role;');
    }
  }
  return { db, as };
}
