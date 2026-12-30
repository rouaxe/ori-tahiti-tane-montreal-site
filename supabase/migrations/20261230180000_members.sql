-- Comptes des membres : chaque inscription a des périodes (un forfait payé, ses séances, sa durée) et des présences.
-- Un membre connecté ne lit aucune table : il passe par « my_account », qui ne montre que ses propres forfaits.

alter table public.registrations
  drop column paid,
  add column user_id uuid references auth.users (id) on delete set null,
  add column plan_sessions smallint not null default 1 check (plan_sessions between 1 and 200),
  add column plan_months smallint not null default 0 check (plan_months between 0 and 24);
create index registrations_user on public.registrations (user_id);
create index registrations_email on public.registrations (lower(email));

create function public.today() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Toronto')::date $$;
revoke all on function public.today() from public, anon, authenticated;

create table public.periods (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references public.registrations (id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  plan_id text not null,
  plan_name text not null,
  price numeric(8, 2) not null check (price >= 0),
  sessions smallint not null check (sessions between 1 and 200),
  -- 0 : pas de date de fin, la période se termine avec ses séances
  months smallint not null check (months between 0 and 24),
  starts_on date not null default public.today(),
  ends_on date,
  paid_at timestamptz,
  paid_by text check (paid_by in ('stripe', 'equipe')),
  -- Ouverte par une présence sans séance restante, et non par un choix de la personne
  auto boolean not null default false,
  reminded_at timestamptz,
  check ((paid_at is null) = (paid_by is null))
);
create index periods_latest on public.periods (registration_id, created_at desc);
create table public.attendances (
  period_id uuid not null references public.periods (id) on delete cascade,
  held_on date not null,
  primary key (period_id, held_on)
);
alter table public.periods enable row level security;
alter table public.attendances enable row level security;
revoke all on public.periods, public.attendances from anon, authenticated;
grant select on public.periods, public.attendances to authenticated;
grant select, update on public.periods to service_role;
grant select on public.attendances to service_role;
create policy "l'équipe lit les périodes" on public.periods for select to authenticated using ((select public.is_admin()));
create policy "l'équipe lit les présences" on public.attendances for select to authenticated using ((select public.is_admin()));

-- Chaque nouvelle inscription ouvre une première période, à payer
create function public.first_period() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.periods (registration_id, plan_id, plan_name, price, sessions, months) values (new.id, new.plan_id, new.plan_name, new.plan_price, new.plan_sessions, new.plan_months);
  return new;
end $$;
revoke all on function public.first_period() from public, anon, authenticated;
create trigger first_period after insert on public.registrations for each row execute function public.first_period();

create function public.latest_period(p_registration uuid) returns public.periods language sql stable security definer set search_path = '' as $$
  select p from public.periods p where p.registration_id = p_registration order by p.created_at desc limit 1;
$$;
-- Payée, pas finie, et avec au moins une séance
create function public.is_running(p public.periods) returns boolean language sql stable security definer set search_path = '' as $$
  select p.paid_at is not null and (p.ends_on is null or p.ends_on >= public.today()) and (select count(*) from public.attendances a where a.period_id = p.id) < p.sessions;
$$;
-- La période où compter une présence ou un paiement : celle en cours, sinon une nouvelle avec le même forfait
create function public.open_period(p_registration uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare last public.periods; made uuid;
begin
  -- Deux clics en même temps n'ouvrent pas deux périodes
  perform 1 from public.registrations where id = p_registration for update;
  if not found then raise exception 'inscription introuvable'; end if;
  last := public.latest_period(p_registration);
  if last.id is not null and (last.paid_at is null or public.is_running(last)) then return last.id; end if;
  insert into public.periods (registration_id, plan_id, plan_name, price, sessions, months, auto)
    select p_registration, coalesce(last.plan_id, r.plan_id), coalesce(last.plan_name, r.plan_name), coalesce(last.price, r.plan_price), coalesce(last.sessions, r.plan_sessions), coalesce(last.months, r.plan_months), true
    from public.registrations r where r.id = p_registration returning id into made;
  return made;
end $$;
create function public.mark_paid(p_period uuid, p_by text) returns void language sql security definer set search_path = '' as $$
  -- Le mois commence au paiement, ou à la première séance si elle a eu lieu avant
  update public.periods p set paid_at = now(), paid_by = p_by, starts_on = s.d, ends_on = case when p.months > 0 then (s.d + make_interval(months => p.months))::date - 1 end
  from (select least(public.today(), (select min(a.held_on) from public.attendances a where a.period_id = p_period)) as d) s
  where p.id = p_period and p.paid_at is null;
$$;
revoke all on function public.latest_period(uuid), public.is_running(public.periods), public.open_period(uuid), public.mark_paid(uuid, text) from public, anon, authenticated;
grant execute on function public.mark_paid(uuid, text) to service_role;

-- ---------- Ce que fait l'équipe ----------
create function public.set_paid(p_registration uuid, p_paid boolean) returns void language plpgsql security definer set search_path = '' as $$
declare last public.periods;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  if p_paid then perform public.mark_paid(public.open_period(p_registration), 'equipe'); return; end if;
  last := public.latest_period(p_registration);
  if last.paid_by = 'stripe' then raise exception 'paiement en ligne' using errcode = 'P0001'; end if;
  update public.periods set paid_at = null, paid_by = null, ends_on = null where id = last.id;
end $$;
create function public.set_present(p_registration uuid, p_present boolean) returns void language plpgsql security definer set search_path = '' as $$
declare last public.periods;
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  -- Une seule présence par jour, même si le forfait a changé entre-temps
  if p_present then
    if not exists (select 1 from public.attendances a join public.periods p on p.id = a.period_id where p.registration_id = p_registration and a.held_on = public.today()) then
      insert into public.attendances (period_id, held_on) values (public.open_period(p_registration), public.today());
    end if;
    return;
  end if;
  delete from public.attendances a using public.periods p where p.id = a.period_id and p.registration_id = p_registration and a.held_on = public.today();
  -- La période ouverte par ce clic disparaît avec lui
  last := public.latest_period(p_registration);
  if last.auto and last.paid_at is null and not exists (select 1 from public.attendances where period_id = last.id) then delete from public.periods where id = last.id; end if;
end $$;
-- Les comptes créés : le courriel et les dates, rien d'autre
create function public.accounts() returns table (email text, created_at timestamptz, last_sign_in_at timestamptz, google boolean, name text) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise insufficient_privilege; end if;
  return query select u.email::text, u.created_at, u.last_sign_in_at, coalesce(u.raw_app_meta_data -> 'providers' ? 'google', false), (select string_agg(r.name, ', ' order by r.created_at) from public.registrations r where r.user_id = u.id)
    from auth.users u where u.email_confirmed_at is not null and not exists (select 1 from public.admins a where a.user_id = u.id) order by u.created_at desc limit 1000;
end $$;
-- Pour refuser poliment un membre qui se trompe de porte, avant de lui demander un code de téléphone
create function public.in_team() returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.admins a where a.user_id = (select auth.uid())) $$;

-- ---------- Ce que voit un membre ----------
create function public.my_account() returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); mail text;
begin
  select u.email into mail from auth.users u where u.id = me and u.email_confirmed_at is not null;
  if mail is null then raise insufficient_privilege; end if;
  -- Un courriel vérifié retrouve les inscriptions faites avec lui
  update public.registrations set user_id = me where user_id is null and lower(email) = lower(mail);
  return jsonb_build_object('email', mail, 'people', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'periods', (
      select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'planId', p.plan_id, 'planName', p.plan_name, 'price', p.price, 'sessions', p.sessions, 'startsOn', p.starts_on, 'endsOn', p.ends_on, 'paidAt', p.paid_at, 'paidBy', p.paid_by,
        'attended', (select coalesce(jsonb_agg(a.held_on order by a.held_on desc), '[]') from public.attendances a where a.period_id = p.id)) order by p.created_at desc), '[]')
      from public.periods p where p.registration_id = r.id)) order by r.created_at)
    from public.registrations r where r.user_id = me), '[]'::jsonb));
end $$;
-- Un membre choisit son prochain forfait. Le prix vient de la fonction « member », jamais du navigateur.
create function public.choose_plan(p_user uuid, p_registration uuid, p_plan_id text, p_plan_name text, p_price numeric, p_sessions integer, p_months integer) returns uuid language plpgsql security definer set search_path = '' as $$
declare last public.periods; made uuid;
begin
  perform 1 from public.registrations where id = p_registration and user_id = p_user for update;
  if not found then return null; end if;
  last := public.latest_period(p_registration);
  if public.is_running(last) then return null; end if;
  if last.paid_at is null then
    update public.periods set plan_id = p_plan_id, plan_name = p_plan_name, price = p_price, sessions = p_sessions, months = p_months, auto = false where id = last.id returning id into made;
  end if;
  if made is null then
    insert into public.periods (registration_id, plan_id, plan_name, price, sessions, months) values (p_registration, p_plan_id, p_plan_name, p_price, p_sessions, p_months) returning id into made;
  end if;
  return made;
end $$;
revoke all on function public.set_paid(uuid, boolean), public.set_present(uuid, boolean), public.accounts(), public.in_team(), public.my_account(), public.choose_plan(uuid, uuid, text, text, numeric, integer, integer) from public, anon, authenticated;
grant execute on function public.set_paid(uuid, boolean), public.set_present(uuid, boolean), public.accounts(), public.in_team(), public.my_account() to authenticated;
grant execute on function public.choose_plan(uuid, uuid, text, text, numeric, integer, integer) to service_role;

-- ---------- Rappels ----------
-- Une seule fois par période : 3 jours sans paiement, plus de séance, ou période finie
create function public.due_periods() returns table (id uuid, name text, email text, lang text, plan_name text, price numeric, reason text) language sql stable security definer set search_path = '' as $$
  select p.id, r.name, coalesce(u.email::text, r.email), r.lang, p.plan_name, p.price,
    case when p.paid_at is null then 'a-payer' when p.ends_on < public.today() then 'termine' else 'epuise' end
  from public.registrations r cross join lateral (select * from public.periods x where x.registration_id = r.id order by x.created_at desc limit 1) p
  left join auth.users u on u.id = r.user_id and u.email_confirmed_at is not null
  where r.status <> 'archivee' and p.reminded_at is null
    and ((p.paid_at is null and p.created_at < now() - interval '3 days') or (p.paid_at is not null and not public.is_running((select y from public.periods y where y.id = p.id))))
  order by p.created_at limit 40;
$$;
revoke all on function public.due_periods() from public, anon, authenticated;
grant execute on function public.due_periods() to service_role;
