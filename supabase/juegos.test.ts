// Reglas de la Etapa 2 (juegos) contra Postgres real con PGlite.
import { beforeAll, describe, expect, it } from 'vitest';
import { testDb } from './testdb';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';
const D = '00000000-0000-4000-8000-00000000000d';
const P1 = '11111111-0000-4000-8000-000000000001';
const P2 = '11111111-0000-4000-8000-000000000002';
const TAG = (n: number) => `etiqueta-de-prueba-${String(n).padStart(4, '0')}`;
const sealed = (s: string) => JSON.stringify({ iv: 'x', ct: s });

let as: Awaited<ReturnType<typeof testDb>>['as'];

beforeAll(async () => {
  const t = await testDb([A, B, C, D], ['001_nosotros.sql', '002_juegos.sql']);
  as = t.as;
  const hash = (await t.db.query<{ h: string }>(`select encode(sha256(convert_to('tok-de-prueba-1234','UTF8')),'hex') h`)).rows[0].h;
  await as(A, `select create_couple($1, $2, '{}', '{}', null, null)`, [P1, hash]);
  await as(B, `select join_couple($1, 'tok-de-prueba-1234', null)`, [P1]);
  // otra pareja (C sola) para comprobar aislamiento
  await as(C, `select create_couple($1, 'x', '{}', '{}', null, null)`, [P2]);
});

const play = (u: string, couple: string, round: number) =>
  as(u, `insert into game_plays (couple_id, user_id, kind, round, body) values ($1,$2,'conoces',$3,$4)`, [couple, u, round, sealed(`${u}-${round}`)]);
const swipe = (u: string, couple: string, tag: string, liked: boolean) =>
  as(u, `insert into swipes (couple_id, user_id, deck, tag, liked) values ($1,$2,'peliculas',$3,$4)`, [couple, u, tag, liked]);

describe('¿Cuánto me conoces?', () => {
  it('la jugada de la pareja se ve solo después de jugar la misma ronda', async () => {
    await play(A, P1, 1);
    expect(await as(B, `select * from game_plays`)).toHaveLength(0);
    expect(await as(B, `select * from game_rounds('conoces')`)).toEqual([{ round: 1, mine: false, partner: true }]);
    expect(await as(A, `select * from game_rounds('conoces')`)).toEqual([{ round: 1, mine: true, partner: false }]);
    await play(B, P1, 1);
    expect(await as(A, `select user_id from game_plays order by user_id`)).toHaveLength(2);
    await play(A, P1, 2);
    expect(await as(B, `select round from game_plays order by round`)).toHaveLength(2); // ronda 1 de ambos, no la 2 de A
  });

  it('no se juega por otro, ni dos veces, ni se edita, ni la ve un intruso', async () => {
    await expect(as(A, `insert into game_plays (couple_id, user_id, kind, round, body) values ($1,$2,'conoces',5,'{}')`, [P1, B])).rejects.toThrow(/row-level security/);
    await expect(play(A, P1, 1)).rejects.toThrow(/duplicate key/);
    await expect(as(A, `update game_plays set body = '{}'`)).rejects.toThrow(/permission denied/);
    await expect(play(C, P1, 9)).rejects.toThrow(/row-level security/);
    expect(await as(C, `select * from game_plays`)).toHaveLength(0);
    expect(await as(C, `select * from game_rounds('conoces')`)).toHaveLength(0);
  });
});

describe('match', () => {
  it('solo se ven los "me gusta" en común', async () => {
    await swipe(A, P1, TAG(1), true);
    await swipe(A, P1, TAG(2), true);
    await swipe(A, P1, TAG(3), false);
    await swipe(B, P1, TAG(1), true); // match
    await swipe(B, P1, TAG(2), false);
    await swipe(B, P1, TAG(3), true);

    const ofA = await as<{ user_id: string; tag: string }>(A, `select user_id, tag from swipes where user_id <> $1`, [A]);
    expect(ofA.map((r) => r.tag)).toEqual([TAG(1)]); // A no ve que a B le gustó la 3 ni que rechazó la 2
    const ofB = await as<{ tag: string }>(B, `select tag from swipes where user_id <> $1`, [B]);
    expect(ofB.map((r) => r.tag)).toEqual([TAG(1)]);
  });

  it('no se puede deslizar por otro y solo se borran los propios', async () => {
    await expect(as(A, `insert into swipes (couple_id, user_id, deck, tag, liked) values ($1,$2,'peliculas',$3,true)`, [P1, B, TAG(9)])).rejects.toThrow(/row-level security/);
    await expect(swipe(C, P1, TAG(1), true)).rejects.toThrow(/row-level security/);
    await as(A, `delete from swipes`);
    expect(await as(A, `select * from swipes`)).toHaveLength(0);
    expect(await as(B, `select * from swipes`)).toHaveLength(3); // los de B siguen
    await expect(as(A, `update swipes set liked = true`)).rejects.toThrow(/permission denied/);
  });

  it('al salir se borran jugadas y deslizadas propias', async () => {
    await as(B, `select leave_couple()`);
    expect(await as(A, `select * from game_plays where user_id <> $1`, [A])).toHaveLength(0);
    await swipe(A, P1, TAG(1), true);
    expect(await as(A, `select * from swipes where user_id <> $1`, [A])).toHaveLength(0);
  });
});
