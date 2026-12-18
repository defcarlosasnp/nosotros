-- Nosotros · Etapa 3: recuerdos, fotos cifradas y notificaciones push
-- Ejecutar DESPUÉS de 002_juegos.sql. Se puede ejecutar más de una vez.

-- ── Recuerdos y fechas ────────────────────────────────────────────────────
-- Todo el contenido (título, fecha, lugar, nota) va cifrado en `body`.
-- `photo` es la ruta de la foto cifrada en Storage (bucket "fotos").
create table if not exists public.memories (
  id uuid primary key,
  couple_id uuid not null references public.couples(id) on delete cascade,
  author uuid references auth.users(id) on delete set null,
  body jsonb not null check (pg_column_size(body) < 20000),
  photo text check (photo is null or length(photo) < 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists memories_couple on public.memories (couple_id);

alter table public.memories enable row level security;

drop policy if exists memories_select on public.memories;
create policy memories_select on public.memories for select to authenticated
  using (couple_id = public.my_couple());

drop policy if exists memories_insert on public.memories;
create policy memories_insert on public.memories for insert to authenticated
  with check (couple_id = public.my_couple() and author = auth.uid());

-- Los recuerdos son de los dos: ambos pueden editarlos y borrarlos.
drop policy if exists memories_update on public.memories;
create policy memories_update on public.memories for update to authenticated
  using (couple_id = public.my_couple()) with check (couple_id = public.my_couple());

drop policy if exists memories_delete on public.memories;
create policy memories_delete on public.memories for delete to authenticated
  using (couple_id = public.my_couple());

revoke all on public.memories from anon, authenticated;
grant select, delete on public.memories to authenticated;
grant insert (id, couple_id, author, body, photo) on public.memories to authenticated;
grant update (body, photo, updated_at) on public.memories to authenticated;

-- ── Fotos cifradas (Storage) ──────────────────────────────────────────────
-- Ruta: <id de la pareja>/<id de la foto>. Solo la pareja puede leer, subir o borrar.
insert into storage.buckets (id, name, public) values ('fotos', 'fotos', false) on conflict (id) do nothing;

drop policy if exists fotos_select on storage.objects;
create policy fotos_select on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = public.my_couple()::text);

drop policy if exists fotos_insert on storage.objects;
create policy fotos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = public.my_couple()::text);

drop policy if exists fotos_delete on storage.objects;
create policy fotos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = public.my_couple()::text);

-- ── Notificaciones push ───────────────────────────────────────────────────
create table if not exists public.push_subscriptions (
  endpoint text primary key check (length(endpoint) < 1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  daily boolean not null default true,       -- recordatorio diario activado
  last_daily date,                           -- último recordatorio enviado
  created_at timestamptz not null default now()
);
create index if not exists push_user on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
drop policy if exists push_own on public.push_subscriptions;
create policy push_own on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
drop policy if exists push_delete on public.push_subscriptions;
create policy push_delete on public.push_subscriptions for delete to authenticated using (user_id = auth.uid());

revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

-- Llaves VAPID: las genera la función "push" la primera vez. Nadie más que el servidor las lee.
create table if not exists public.push_config (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;

-- Guardar (o mover a esta cuenta) la suscripción de este navegador.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_daily boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión'; end if;
  insert into push_subscriptions (endpoint, user_id, p256dh, auth, daily)
    values (p_endpoint, auth.uid(), p_p256dh, p_auth, p_daily)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, daily = excluded.daily;
end $$;

-- Para la función "push" (solo servidor): suscripciones de la pareja de quien llama.
create or replace function public.partner_subscriptions(p_user uuid)
returns table (endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth
  from members me
  join members other on other.couple_id = me.couple_id and other.user_id <> me.user_id
  join push_subscriptions s on s.user_id = other.user_id
  where me.user_id = p_user
$$;

-- Para el recordatorio diario: quienes tienen pareja, no han respondido hoy (hora de Chile)
-- y no han recibido el recordatorio hoy. Marca el envío para no repetirlo.
create or replace function public.take_daily_targets()
returns table (endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = public as $$
declare hoy date := (now() at time zone 'America/Santiago')::date;
begin
  return query
  with t as (
    update push_subscriptions s set last_daily = hoy
    where s.daily
      and (s.last_daily is null or s.last_daily < hoy)
      and exists (select 1 from members m where m.user_id = s.user_id
                    and (select count(*) from members m2 where m2.couple_id = m.couple_id) = 2)
      and not exists (select 1 from answers a where a.user_id = s.user_id and a.day = hoy)
    returning s.endpoint, s.p256dh, s.auth
  )
  select * from t;
end $$;

revoke all on function public.save_push_subscription(text, text, text, boolean), public.partner_subscriptions(uuid), public.take_daily_targets() from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text, boolean) to authenticated;
-- partner_subscriptions y take_daily_targets quedan solo para el rol de servicio (la función "push").
grant execute on function public.partner_subscriptions(uuid), public.take_daily_targets() to service_role;
grant select, insert, update, delete on public.push_subscriptions, public.push_config to service_role;

-- Salir de la pareja: también borra tus suscripciones. Si eras el último, se borra todo
-- (los recuerdos caen con la pareja; las fotos las borra la app con la API de Storage,
-- porque Supabase no permite borrar archivos directo desde SQL).
create or replace function public.leave_couple() returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple();
begin
  if cid is null then return; end if;
  delete from answers where couple_id = cid and user_id = auth.uid();
  delete from game_plays where couple_id = cid and user_id = auth.uid();
  delete from swipes where couple_id = cid and user_id = auth.uid();
  delete from push_subscriptions where user_id = auth.uid();
  delete from members where user_id = auth.uid();
  if not exists (select 1 from members where couple_id = cid) then
    delete from couples where id = cid;
  end if;
end $$;
