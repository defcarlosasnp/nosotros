-- Nosotros · esquema inicial
-- El servidor nunca ve textos en claro: nombres, fechas y respuestas llegan cifrados
-- (AES-GCM con la llave de la pareja, que solo existe en los dispositivos).
-- Pegar completo en Supabase → SQL Editor → Run. Se puede ejecutar más de una vez.

-- ── Tablas ────────────────────────────────────────────────────────────────
create table if not exists public.couples (
  id uuid primary key,
  created_at timestamptz not null default now(),
  started_on date not null default current_date,      -- base para rotar la pregunta del día
  invite_hash text,                                    -- sha256 del token de invitación (null cuando ya se unieron)
  wrapped_key jsonb not null,                          -- llave envuelta con el código de recuperación
  key_check jsonb not null,                            -- valor sellado para verificar la llave
  meta jsonb                                           -- datos de la pareja, cifrados (fecha de aniversario, etc.)
);

create table if not exists public.members (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null unique references auth.users(id) on delete cascade,  -- una pareja por cuenta
  joined_at timestamptz not null default now(),
  profile jsonb,                                       -- nombre/apodo cifrado
  primary key (couple_id, user_id)
);

create table if not exists public.answers (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  question_id text not null check (length(question_id) <= 40),
  body jsonb not null check (pg_column_size(body) < 20000),   -- respuesta cifrada
  created_at timestamptz not null default now(),
  primary key (couple_id, user_id, day)
);

-- ── Funciones auxiliares (security definer para no recurrir en RLS) ────────
create or replace function public.my_couple() returns uuid
language sql stable security definer set search_path = public as $$
  select couple_id from public.members where user_id = auth.uid()
$$;

create or replace function public.i_answered(p_day date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.answers
                 where couple_id = public.my_couple() and day = p_day and user_id = auth.uid())
$$;

-- ── RLS ───────────────────────────────────────────────────────────────────
alter table public.couples enable row level security;
alter table public.members enable row level security;
alter table public.answers enable row level security;

drop policy if exists couples_select on public.couples;
create policy couples_select on public.couples for select to authenticated
  using (id = public.my_couple());

drop policy if exists couples_update on public.couples;
create policy couples_update on public.couples for update to authenticated
  using (id = public.my_couple()) with check (id = public.my_couple());

drop policy if exists members_select on public.members;
create policy members_select on public.members for select to authenticated
  using (couple_id = public.my_couple());

drop policy if exists members_update on public.members;
create policy members_update on public.members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Mi respuesta siempre; la de mi pareja solo si yo ya respondí ese mismo día.
drop policy if exists answers_select on public.answers;
create policy answers_select on public.answers for select to authenticated
  using (
    couple_id = public.my_couple() and (
      user_id = auth.uid()
      or public.i_answered(day)
    )
  );

-- Solo se responde por uno mismo, dentro de la pareja y para un día cercano a hoy
-- (±1 por zonas horarias). Las respuestas no se editan ni se borran.
drop policy if exists answers_insert on public.answers;
create policy answers_insert on public.answers for insert to authenticated
  with check (
    user_id = auth.uid()
    and couple_id = public.my_couple()
    and day between current_date - 1 and current_date + 1
  );

-- Permisos de columna: lo que no está aquí no se puede tocar desde el cliente.
revoke all on public.couples, public.members, public.answers from anon, authenticated;
grant select on public.couples, public.members, public.answers to authenticated;
grant update (meta) on public.couples to authenticated;
grant update (profile) on public.members to authenticated;
grant insert (couple_id, user_id, day, question_id, body) on public.answers to authenticated;

-- ── RPC ───────────────────────────────────────────────────────────────────
-- Crear pareja: la llave se genera en el teléfono; aquí solo llega envuelta.
create or replace function public.create_couple(
  p_id uuid, p_invite_hash text, p_wrapped jsonb, p_check jsonb, p_meta jsonb, p_profile jsonb
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then
    raise exception 'Ya perteneces a una pareja';
  end if;
  insert into couples (id, invite_hash, wrapped_key, key_check, meta)
    values (p_id, p_invite_hash, p_wrapped, p_check, p_meta);
  insert into members (couple_id, user_id, profile) values (p_id, auth.uid(), p_profile);
end $$;

-- Unirse con el enlace: se valida el token contra su hash y el cupo de 2.
create or replace function public.join_couple(p_id uuid, p_token text, p_profile jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare c couples;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión'; end if;
  select * into c from couples where id = p_id for update;
  if not found or c.invite_hash is null
     or c.invite_hash <> encode(sha256(convert_to(p_token, 'UTF8')), 'hex') then
    raise exception 'La invitación no es válida o ya se usó';
  end if;
  if exists (select 1 from members where user_id = auth.uid()) then
    raise exception 'Ya perteneces a una pareja';
  end if;
  if (select count(*) from members where couple_id = p_id) >= 2 then
    raise exception 'Esta pareja ya está completa';
  end if;
  insert into members (couple_id, user_id, profile) values (p_id, auth.uid(), p_profile);
  update couples set invite_hash = null where id = p_id;
end $$;

-- Nueva invitación (si se perdió el enlace y la pareja aún no se une).
create or replace function public.renew_invite(p_invite_hash text) returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple();
begin
  if cid is null then raise exception 'No perteneces a una pareja'; end if;
  if (select count(*) from members where couple_id = cid) >= 2 then
    raise exception 'Tu pareja ya se unió';
  end if;
  update couples set invite_hash = p_invite_hash where id = cid;
end $$;

-- ¿Mi pareja ya respondió? (sin revelar la respuesta)
create or replace function public.partner_answered(p_day date) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from answers
                 where couple_id = my_couple() and day = p_day and user_id <> auth.uid())
$$;

-- Días en que respondieron ambos (para la racha), sin revelar contenidos.
create or replace function public.both_answered_days() returns setof date
language sql stable security definer set search_path = public as $$
  select day from answers where couple_id = my_couple()
  group by day having count(*) >= 2 order by day
$$;

-- Salir de la pareja. Si no queda nadie, se borra todo (respuestas incluidas).
create or replace function public.leave_couple() returns void
language plpgsql security definer set search_path = public as $$
declare cid uuid := my_couple();
begin
  if cid is null then return; end if;
  delete from answers where couple_id = cid and user_id = auth.uid();
  delete from members where user_id = auth.uid();
  if not exists (select 1 from members where couple_id = cid) then
    delete from couples where id = cid;
  end if;
end $$;

revoke all on function public.my_couple(), public.i_answered(date), public.create_couple(uuid, text, jsonb, jsonb, jsonb, jsonb),
  public.join_couple(uuid, text, jsonb), public.renew_invite(text), public.partner_answered(date),
  public.both_answered_days(), public.leave_couple() from public, anon;
grant execute on function public.my_couple(), public.i_answered(date), public.create_couple(uuid, text, jsonb, jsonb, jsonb, jsonb),
  public.join_couple(uuid, text, jsonb), public.renew_invite(text), public.partner_answered(date),
  public.both_answered_days(), public.leave_couple() to authenticated;
