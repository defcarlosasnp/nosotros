// Prueba la migración real con PGlite (Postgres en WASM), simulando auth de Supabase.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';

const sql = readFileSync(fileURLToPath(new URL('./migrations/001_nosotros.sql', import.meta.url)), 'utf8');

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';
const P1 = '11111111-0000-4000-8000-000000000001';
const P2 = '11111111-0000-4000-8000-000000000002';
const TOKEN = 'token-secreto-de-prueba';

let db: PGlite;

async function as<T = Record<string, unknown>>(user: string | null, query: string, params: unknown[] = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${user ?? ''}', false); set role ${user ? 'authenticated' : 'anon'};`);
  try {
    return (await db.query<T>(query, params)).rows;
  } finally {
    await db.exec('reset role;');
  }
}
const sealed = (s: string) => JSON.stringify({ iv: 'x', ct: s });
const today = async () => (await db.query<{ d: string }>(`select current_date::text d`)).rows[0].d;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    insert into auth.users values ('${A}'), ('${B}'), ('${C}');
  `);
  await db.exec(sql);
  await db.exec(sql); // idempotente
});

describe('pareja', () => {
  it('crea una pareja y no permite crear otra', async () => {
    const hash = (await db.query<{ h: string }>(`select encode(sha256(convert_to($1,'UTF8')),'hex') h`, [TOKEN])).rows[0].h;
    await as(A, `select create_couple($1, $2, $3, $4, null, $5)`, [P1, hash, sealed('w'), sealed('k'), sealed('Ana')]);
    await expect(as(A, `select create_couple($1, 'h', '{}', '{}', null, null)`, [P2])).rejects.toThrow(/Ya perteneces/);
    expect(await as(A, `select id from couples`)).toHaveLength(1);
  });

  it('otro usuario no ve la pareja ajena', async () => {
    expect(await as(B, `select * from couples`)).toHaveLength(0);
    expect(await as(B, `select * from members`)).toHaveLength(0);
    expect(await as(null, `select 1`)).toHaveLength(1);
    await expect(as(null, `select * from couples`)).rejects.toThrow(/permission denied/);
  });

  it('rechaza un token incorrecto y acepta el correcto una sola vez', async () => {
    await expect(as(B, `select join_couple($1, 'otro', null)`, [P1])).rejects.toThrow(/no es válida/);
    await as(B, `select join_couple($1, $2, $3)`, [P1, TOKEN, sealed('Beto')]);
    await expect(as(C, `select join_couple($1, $2, null)`, [P1, TOKEN])).rejects.toThrow(/no es válida/);
    expect(await as(B, `select user_id from members order by user_id`)).toHaveLength(2);
    await expect(as(A, `select renew_invite('x')`)).rejects.toThrow(/ya se unió/);
  });

  it('solo se edita el propio perfil y el meta; no la llave envuelta', async () => {
    await as(A, `update members set profile = $1 where user_id = $2`, [sealed('Anita'), B]);
    const rows = await as<{ profile: { ct: string } }>(B, `select profile from members where user_id = $1`, [B]);
    expect(rows[0].profile.ct).toBe('Beto');
    await as(B, `update couples set meta = $1`, [sealed('2020-02-14')]);
    await expect(as(B, `update couples set wrapped_key = '{}'`)).rejects.toThrow(/permission denied/);
  });
});

describe('pregunta del día', () => {
  it('no revela la respuesta de la pareja hasta responder', async () => {
    const d = await today();
    await as(A, `insert into answers (couple_id, user_id, day, question_id, body) values ($1,$2,$3,'q001',$4)`, [P1, A, d, sealed('resp A')]);
    expect(await as(B, `select * from answers`)).toHaveLength(0);
    expect((await as<{ r: boolean }>(B, `select partner_answered($1::date) r`, [d]))[0].r).toBe(true);
    expect((await as<{ r: boolean }>(A, `select partner_answered($1::date) r`, [d]))[0].r).toBe(false);
    expect(await as(A, `select * from answers`)).toHaveLength(1);

    await as(B, `insert into answers (couple_id, user_id, day, question_id, body) values ($1,$2,$3,'q001',$4)`, [P1, B, d, sealed('resp B')]);
    expect(await as(A, `select * from answers`)).toHaveLength(2);
    expect(await as(B, `select * from answers`)).toHaveLength(2);
    expect(await as(A, `select * from both_answered_days()`)).toHaveLength(1);
  });

  it('no deja responder por otro, ni en otra pareja, ni días lejanos, ni editar', async () => {
    const ins = `insert into answers (couple_id, user_id, day, question_id, body) values ($1,$2,$3,'q002',$4)`;
    await expect(as(A, ins, [P1, B, '2000-01-01', sealed('x')])).rejects.toThrow(/row-level security/);
    await expect(as(A, `insert into answers (couple_id, user_id, day, question_id, body) values ($1,$2,current_date + 5,'q',$3)`, [P1, A, sealed('x')])).rejects.toThrow(/row-level security/);
    await expect(as(C, ins, [P1, C, await today(), sealed('x')])).rejects.toThrow(/row-level security/);
    await expect(as(A, `update answers set body = '{}'`)).rejects.toThrow(/permission denied/);
    await expect(as(A, `delete from answers`)).rejects.toThrow(/permission denied/);
  });

  it('el intruso no ve nada ni sabe si respondieron', async () => {
    expect(await as(C, `select * from answers`)).toHaveLength(0);
    expect((await as<{ r: boolean }>(C, `select partner_answered(current_date) r`))[0].r).toBe(false);
  });
});

describe('salir', () => {
  it('al salir ambos se borra la pareja', async () => {
    await as(B, `select leave_couple()`);
    expect(await as(A, `select * from members`)).toHaveLength(1);
    await as(A, `select leave_couple()`);
    expect((await db.query(`select * from couples`)).rows).toHaveLength(0);
    expect((await db.query(`select * from answers`)).rows).toHaveLength(0);
  });
});
