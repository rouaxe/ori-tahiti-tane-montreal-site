-- ‘Ori Tahiti Tāne Montréal : contenu du site, inscriptions et droits.
-- Règle générale : tout est fermé, puis chaque accès est ouvert un par un.

-- ---------- Équipe ----------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- Vrai seulement pour un membre de l'équipe qui a aussi donné le code de son téléphone (aal2).
create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
     and exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------- Contenu du site ----------
create table public.site_content (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 500000),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.site_content (id) values (1);
alter table public.site_content enable row level security;
revoke all on public.site_content from anon, authenticated;
grant select (id, data, updated_at) on public.site_content to anon, authenticated;
grant update (data) on public.site_content to authenticated;
create policy "tout le monde lit le contenu" on public.site_content for select to anon, authenticated using (true);
create policy "l'équipe modifie le contenu" on public.site_content for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Les 50 dernières versions sont gardées, pour revenir en arrière après une erreur.
create table public.site_content_history (
  id bigint generated always as identity primary key,
  data jsonb not null,
  replaced_at timestamptz not null default now()
);
alter table public.site_content_history enable row level security;
revoke all on public.site_content_history from anon, authenticated;
grant select on public.site_content_history to authenticated;
create policy "l'équipe lit l'historique" on public.site_content_history for select to authenticated using ((select public.is_admin()));

create function public.keep_content_history() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.data is distinct from old.data then
    insert into public.site_content_history (data) values (old.data);
    delete from public.site_content_history where id not in (select h.id from public.site_content_history h order by h.id desc limit 50);
  end if;
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end;
$$;
revoke all on function public.keep_content_history() from public, anon, authenticated;
create trigger keep_content_history before update on public.site_content for each row execute function public.keep_content_history();

-- ---------- Courriels ----------
create table public.mail_settings (
  id smallint primary key default 1 check (id = 1),
  notify_email text not null default '' check (length(notify_email) <= 254 and notify_email !~ '[\r\n,;<>]'),
  practice_fr text not null default '' check (length(practice_fr) <= 1500),
  practice_en text not null default '' check (length(practice_en) <= 1500)
);
insert into public.mail_settings (id, notify_email) values (1, 'oritahititane.mtl@gmail.com');
alter table public.mail_settings enable row level security;
revoke all on public.mail_settings from anon, authenticated;
grant select, update on public.mail_settings to authenticated;
create policy "l'équipe lit les réglages" on public.mail_settings for select to authenticated using ((select public.is_admin()));
create policy "l'équipe modifie les réglages" on public.mail_settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Inscriptions et questionnaires de santé ----------
-- Écrites seulement par la fonction « register ». Le site public ne peut ni les lire ni les écrire.
create table public.registrations (
  id uuid primary key,
  created_at timestamptz not null default now(),
  lang text not null check (lang in ('fr', 'en')),
  plan_id text not null,
  plan_name text not null,
  plan_price numeric(8, 2) not null check (plan_price >= 0),
  name text not null check (length(name) between 2 and 120),
  birth_date date not null,
  phone text not null check (length(phone) <= 40),
  email text not null check (length(email) <= 254),
  answers jsonb not null,
  injury_details text not null default '' check (length(injury_details) <= 2000),
  other_details text not null default '' check (length(other_details) <= 2000),
  terms_text text not null,
  consent_text text not null,
  signature text not null check (length(signature) between 2 and 120),
  signed_on date not null,
  status text not null default 'nouvelle' check (status in ('nouvelle', 'confirmee', 'archivee')),
  paid boolean not null default false,
  mail_status text not null default 'attente' check (mail_status in ('attente', 'envoye', 'echec'))
);
create index registrations_recent on public.registrations (created_at desc);
alter table public.registrations enable row level security;
revoke all on public.registrations from anon, authenticated;
grant select, delete on public.registrations to authenticated;
grant update (status, paid) on public.registrations to authenticated;
create policy "l'équipe lit les inscriptions" on public.registrations for select to authenticated using ((select public.is_admin()));
create policy "l'équipe change l'état" on public.registrations for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "l'équipe supprime une fiche" on public.registrations for delete to authenticated using ((select public.is_admin()));

-- ---------- Limite d'envois ----------
create table public.register_attempts (
  ip_hash text not null,
  at timestamptz not null default now()
);
create index register_attempts_recent on public.register_attempts (ip_hash, at);
alter table public.register_attempts enable row level security;
revoke all on public.register_attempts from anon, authenticated;

-- Compte l'essai et dit s'il est permis : 30 par heure pour une même connexion (tout un cours partage le Wi-Fi du studio),
-- 150 par jour en tout, pour qu'un robot ne vide pas le quota de courriels. Le verrou tient même avec des envois simultanés.
create function public.allow_registration(p_ip_hash text, p_max integer default 30, p_total integer default 150) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare n integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('allow_registration', 0));
  delete from public.register_attempts where at < now() - interval '1 day';
  if (select count(*) from public.register_attempts) >= p_total then return false; end if;
  select count(*) into n from public.register_attempts where ip_hash = p_ip_hash and at > now() - interval '1 hour';
  if n >= p_max then return false; end if;
  insert into public.register_attempts (ip_hash) values (p_ip_hash);
  return true;
end;
$$;
revoke all on function public.allow_registration(text, integer, integer) from public, anon, authenticated;
grant execute on function public.allow_registration(text, integer, integer) to service_role;
grant select, insert, update on public.registrations to service_role;
grant select on public.site_content, public.mail_settings to service_role;

-- ---------- Photos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/webp'])
on conflict (id) do nothing;
create policy "l'équipe voit la bibliothèque" on storage.objects for select to authenticated using (bucket_id = 'photos' and (select public.is_admin()));
create policy "l'équipe ajoute des photos" on storage.objects for insert to authenticated with check (bucket_id = 'photos' and (select public.is_admin()));
create policy "l'équipe supprime des photos" on storage.objects for delete to authenticated using (bucket_id = 'photos' and (select public.is_admin()));
