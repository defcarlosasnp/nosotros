-- Nosotros · Etapa 2: juegos
-- Ejecutar DESPUÉS de 001_nosotros.sql. Se puede ejecutar más de una vez.

-- ── "¿Cuánto me conoces?" (y futuros juegos por rondas) ─────────────────────
-- Cada jugada va cifrada. La jugada de tu pareja solo se entrega si ya jugaste esa ronda.
create table if not exists public.game_plays (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('conoces')),
  round int not null check (round between 1 and 100000),
  body jsonb not null check (pg_column_size(body) < 20000),
  created_at timestamptz not null default now(),
  primary key (couple_id, user_id, kind, round)
);

-- ── Match de películas y comida ───────────────────────────────────────────
-- `tag` es un HMAC del ítem con una llave derivada de la llave de la pareja:
-- el servidor no sabe qué película es, pero los dos teléfonos calculan la misma etiqueta.
-- Un "me gusta" de tu pareja solo es visible si tú también le diste "me gusta" (match).
create table if not exists public.swipes (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  deck text not null check (deck in ('peliculas', 'comida')),
  tag text not null check (length(tag) between 20 and 64),
  liked boolean not null,
  created_at timestamptz not null default now(),
  primary key (couple_id, user_id, deck, tag)
);

create or replace function public.i_played(p_kind text, p_round int) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.game_plays
                 where couple_id = public.my_couple() and kind = p_kind and round = p_round and user_id = auth.uid())
$$;

create or replace function public.i_liked(p_deck text, p_tag text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.swipes
                 where couple_id = public.my_couple() and deck = p_deck and tag = p_tag and user_id = auth.uid() and liked)
$$;

alter table public.game_plays enable row level security;
alter table public.swipes enable row level security;

drop policy if exists plays_select on public.game_plays;
create policy plays_select on public.game_plays for select to authenticated
  using (couple_id = public.my_couple() and (user_id = auth.uid() or public.i_played(kind, round)));

drop policy if exists plays_insert on public.game_plays;
create policy plays_insert on public.game_plays for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.my_couple());

drop policy if exists swipes_select on public.swipes;
create policy swipes_select on public.swipes for select to authenticated
  using (couple_id = public.my_couple() and (user_id = auth.uid() or (liked and public.i_liked(deck, tag))));

drop policy if exists swipes_insert on public.swipes;
create policy swipes_insert on public.swipes for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.my_couple());

drop policy if exists swipes_delete on public.swipes;
create policy swipes_delete on public.swipes for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.game_plays, public.swipes from anon, authenticated;
grant select on public.game_plays, public.swipes to authenticated;
grant insert (couple_id, user_id, kind, round, body) on public.game_plays to authenticated;
grant insert (couple_id, user_id, deck, tag, liked) on public.swipes to authenticated;
grant delete on public.swipes to authenticated;

-- Estado de las rondas sin revelar contenidos: quién ya jugó cada una.
create or replace function public.game_rounds(p_kind text)
returns table (round int, mine boolean, partner boolean)
language sql stable security definer set search_path = public as $$
  select g.round,
         bool_or(g.user_id = auth.uid()),
         bool_or(g.user_id <> auth.uid())
  from public.game_plays g
  where g.couple_id = public.my_couple() and g.kind = p_kind
  group by g.round
  order by g.round
$$;

-- Salir de la pareja ahora también borra tus jugadas.
create or replace function public.leave_couple() returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple();
begin
  if cid is null then return; end if;
  delete from answers where couple_id = cid and user_id = auth.uid();
  delete from game_plays where couple_id = cid and user_id = auth.uid();
  delete from swipes where couple_id = cid and user_id = auth.uid();
  delete from members where user_id = auth.uid();
  if not exists (select 1 from members where couple_id = cid) then
    delete from couples where id = cid;
  end if;
end $$;

revoke all on function public.i_played(text, int), public.i_liked(text, text), public.game_rounds(text) from public, anon;
grant execute on function public.i_played(text, int), public.i_liked(text, text), public.game_rounds(text) to authenticated;
