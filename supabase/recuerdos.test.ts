// Reglas de la Etapa 3 (recuerdos, fotos, push) contra Postgres real con PGlite.
import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { testDb } from './testdb';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';
const P1 = '11111111-0000-4000-8000-000000000001';
const P2 = '11111111-0000-4000-8000-000000000002';
const M1 = '22222222-0000-4000-8000-000000000001';
const sealed = (s: string) => JSON.stringify({ iv: 'x', ct: s });

let db: PGlite;
let as: Awaited<ReturnType<typeof testDb>>['as'];

beforeAll(async () => {
  ({ db, as } = await testDb([A, B, C], ['001_nosotros.sql', '002_juegos.sql', '003_recuerdos_push.sql']));
  const hash = (await db.query<{ h: string }>(`select encode(sha256(convert_to('tok-de-prueba-1234','UTF8')),'hex') h`)).rows[0].h;
  await as(A, `select create_couple($1, $2, '{}', '{}', null, null)`, [P1, hash]);
  await as(B, `select join_couple($1, 'tok-de-prueba-1234', null)`, [P1]);
  await as(C, `select create_couple($1, 'x', '{}', '{}', null, null)`, [P2]);
});

describe('recuerdos', () => {
  it('los dos ven y editan; otra pareja no', async () => {
    await as(A, `insert into memories (id, couple_id, author, body) values ($1,$2,$3,$4)`, [M1, P1, A, sealed('playa')]);
    expect(await as(B, `select id from memories`)).toHaveLength(1);
    await as(B, `update memories set body = $1, updated_at = now() where id = $2`, [sealed('playa editada'), M1]);
    expect(await as(C, `select * from memories`)).toHaveLength(0);
    await as(C, `update memories set body = '{}'`);
    await as(C, `delete from memories`);
    expect((await as<{ body: { ct: string } }>(A, `select body from memories`))[0].body.ct).toBe('playa editada');
  });

  it('no se crea a nombre de otro ni en otra pareja, ni se cambia de pareja', async () => {
    const ins = `insert into memories (id, couple_id, author, body) values (gen_random_uuid(),$1,$2,'{}')`;
    await expect(as(A, ins, [P1, B])).rejects.toThrow(/row-level security/);
    await expect(as(C, ins, [P1, C])).rejects.toThrow(/row-level security/);
    await expect(as(A, `update memories set couple_id = $1`, [P2])).rejects.toThrow(/permission denied/);
  });
});

describe('fotos', () => {
  it('solo dentro de la carpeta de la propia pareja', async () => {
    await as(A, `insert into storage.objects (bucket_id, name) values ('fotos', $1)`, [`${P1}/foto1`]);
    await expect(as(A, `insert into storage.objects (bucket_id, name) values ('fotos', $1)`, [`${P2}/intrusa`])).rejects.toThrow(/row-level security/);
    expect(await as(B, `select name from storage.objects`)).toHaveLength(1);
    expect(await as(C, `select name from storage.objects`)).toHaveLength(0);
    await as(C, `delete from storage.objects`);
    expect(await as(B, `select name from storage.objects`)).toHaveLength(1);
  });
});

describe('push', () => {
  it('cada uno guarda y ve solo sus suscripciones; el servidor encuentra las de la pareja', async () => {
    await as(A, `select save_push_subscription('https://push/a', 'pa', 'aa', true)`);
    await as(B, `select save_push_subscription('https://push/b', 'pb', 'ab', true)`);
    expect(await as(A, `select endpoint from push_subscriptions`)).toEqual([{ endpoint: 'https://push/a' }]);
    await expect(as(A, `select * from partner_subscriptions($1)`, [A])).rejects.toThrow(/permission denied/);
    await expect(as(null, `select save_push_subscription('x','y','z',true)`)).rejects.toThrow(/permission denied/);
    expect(await as('service', `select endpoint from partner_subscriptions($1)`, [A])).toEqual([{ endpoint: 'https://push/b' }]);
    await expect(as(A, `select * from push_config`)).rejects.toThrow(/permission denied/);
  });

  it('el mismo navegador cambia de cuenta sin duplicarse', async () => {
    await as(C, `select save_push_subscription('https://push/a', 'pa2', 'aa2', true)`);
    expect(await as(A, `select * from push_subscriptions`)).toHaveLength(0);
    expect(await as(C, `select endpoint from push_subscriptions`)).toHaveLength(1);
    await as(A, `select save_push_subscription('https://push/a', 'pa', 'aa', true)`);
  });

  it('recordatorio diario: una vez al día y solo a quien no ha respondido', async () => {
    const hoy = (await db.query<{ d: string }>(`select ((now() at time zone 'America/Santiago')::date)::text d`)).rows[0].d;
    await as(B, `insert into answers (couple_id, user_id, day, question_id, body) values ($1,$2,$3,'q001','{}')`, [P1, B, hoy]).catch(() => {});
    const first = await as<{ endpoint: string }>('service', `select endpoint from take_daily_targets()`);
    const answeredToday = (await db.query(`select 1 from answers where user_id = $1 and day = $2`, [B, hoy])).rows.length > 0;
    expect(first.map((r) => r.endpoint)).toEqual(answeredToday ? ['https://push/a'] : ['https://push/a', 'https://push/b'].sort());
    expect(await as('service', `select * from take_daily_targets()`)).toHaveLength(0);
  });
});
