\set ON_ERROR_STOP on
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-4000-8000-000000000001', 'equipe@b.ca', now()), ('00000000-0000-4000-8000-000000000002', 'autre@b.ca', now()), ('00000000-0000-4000-8000-000000000003', 'A@b.ca', now()), ('00000000-0000-4000-8000-000000000004', 'a@b.ca', null);
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000000001');
insert into public.registrations (id, lang, plan_id, plan_name, plan_price, name, birth_date, phone, email, answers, terms_text, consent_text, signature, signed_on, plan_sessions, plan_months)
values ('00000000-0000-4000-8000-0000000000aa', 'fr', 'mensuel', 'Mensuel', 50, 'Essai Un', '1990-01-01', '5145550123', 'a@b.ca', '[]', 't', 'c', 'Essai Un', '2026-01-01', 2, 1);

-- Exécute une commande et dit combien de lignes elle touche, ou « refusé »
create function public.t_try(cmd text) returns text language plpgsql as $$
declare n integer; begin execute cmd; get diagnostics n = row_count; return n::text; exception when insufficient_privilege or check_violation then return 'refusé'; end $$;
grant execute on function public.t_try(text) to anon, authenticated;
create table public.t_result (ok boolean, label text); grant all on public.t_result to anon, authenticated, service_role;
create function public.t_is(label text, got text, want text) returns void language sql as $$ insert into public.t_result values (got is not distinct from want, label || ' : ' || coalesce(got, 'null') || ' (attendu ' || want || ')') $$;

-- 1. Visiteur
set role anon; select set_config('request.jwt.claims', '{}', false);
select public.t_is('visiteur lit le contenu', public.t_try('select data from public.site_content'), '1');
select public.t_is('visiteur change le contenu', public.t_try($$update public.site_content set data = '{}'$$), 'refusé');
select public.t_is('visiteur lit les inscriptions', public.t_try('select * from public.registrations'), 'refusé');
select public.t_is('visiteur écrit une inscription', public.t_try($$insert into public.registrations (id) values (gen_random_uuid())$$), 'refusé');
select public.t_is('visiteur lit les périodes', public.t_try('select * from public.periods'), 'refusé');
select public.t_is('visiteur ouvre un compte', public.t_try('select public.my_account()'), 'refusé');
select public.t_is('visiteur lit les courriels', public.t_try('select * from public.mail_settings'), 'refusé');
select public.t_is('visiteur lit les admins', public.t_try('select * from public.admins'), 'refusé');
select public.t_is('visiteur lit l''historique', public.t_try('select * from public.site_content_history'), 'refusé');
select public.t_is('visiteur appelle la limite', public.t_try($$select public.allow_registration('x')$$), 'refusé');
select public.t_is('visiteur lit les essais', public.t_try('select * from public.register_attempts'), 'refusé');
select public.t_is('visiteur ajoute une photo', public.t_try($$insert into storage.objects (bucket_id, name) values ('photos', 'x')$$), 'refusé');
reset role;
-- 2. Compte connecté qui n'est pas de l'équipe, même avec le code du téléphone
set role authenticated; select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal2"}', false);
select public.t_is('étranger lit les inscriptions', public.t_try('select * from public.registrations'), '0');
select public.t_is('étranger change le contenu', public.t_try($$update public.site_content set data = '{"a":1}'$$), '0');
select public.t_is('étranger se nomme admin', public.t_try($$insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000000002')$$), 'refusé');
select public.t_is('étranger supprime', public.t_try('delete from public.registrations'), '0');
select public.t_is('étranger lit les périodes', public.t_try('select * from public.periods'), '0');
select public.t_is('étranger se dit payé', public.t_try($$select public.set_paid('00000000-0000-4000-8000-0000000000aa', true)$$), 'refusé');
select public.t_is('étranger note une présence', public.t_try($$select public.set_present('00000000-0000-4000-8000-0000000000aa', true)$$), 'refusé');
select public.t_is('étranger lit les comptes', public.t_try('select * from public.accounts()'), 'refusé');
select public.t_is('étranger choisit un prix', public.t_try($$select public.choose_plan(auth.uid(), '00000000-0000-4000-8000-0000000000aa', 'x', 'x', 0, 9, 9)$$), 'refusé');
select public.t_is('étranger ne voit pas la fiche d''une autre personne', (public.my_account() -> 'people')::text, '[]');
select public.t_is('étranger hors de l''équipe', public.in_team()::text, 'false');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000004","aal":"aal1"}', false);
select public.t_is('courriel non vérifié', public.t_try('select public.my_account()'), 'refusé');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","aal":"aal1"}', false);
select public.t_is('membre voit son forfait', public.my_account() #>> '{people,0,periods,0,planName}', 'Mensuel');
select public.t_is('membre ne voit pas ses réponses de santé par ce chemin', (public.my_account()::text ~ 'answers|phone|birth')::text, 'false');
select public.t_is('membre lit la table', public.t_try('select * from public.registrations'), '0');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","aal":"aal2"}', false);
select public.t_is('étranger lit les courriels', public.t_try('select * from public.mail_settings'), '0');
-- 3. Membre de l'équipe avec le mot de passe seulement
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal1"}', false);
select public.t_is('mot de passe seul : inscriptions', public.t_try('select * from public.registrations'), '0');
select public.t_is('mot de passe seul : contenu', public.t_try($$update public.site_content set data = '{"a":1}'$$), '0');
select public.t_is('mot de passe seul : photo', public.t_try($$insert into storage.objects (bucket_id, name) values ('photos', 'x')$$), 'refusé');
-- 4. Membre de l'équipe, mot de passe et code
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","aal":"aal2"}', false);
select public.t_is('équipe lit les inscriptions', public.t_try('select * from public.registrations'), '1');
select public.t_is('équipe change le contenu', public.t_try($$update public.site_content set data = '{"a":2}'$$), '1');
select public.t_is('équipe lit l''historique', public.t_try('select * from public.site_content_history'), '1');
select public.t_is('équipe change l''état', public.t_try($$update public.registrations set status = 'confirmee'$$), '1');
select public.t_is('équipe réécrit des réponses de santé', public.t_try($$update public.registrations set answers = '[]'$$), 'refusé');
select public.t_is('équipe règle les courriels', public.t_try($$update public.mail_settings set notify_email = 'x@y.ca'$$), '1');
select public.t_is('courriel piégé', public.t_try($$update public.mail_settings set notify_email = E'x@y.ca\nBcc: z@z.ca'$$), 'refusé');
select public.t_is('équipe ajoute une photo', public.t_try($$insert into storage.objects (bucket_id, name) values ('photos', 'x')$$), '1');
select public.t_is('équipe écrit hors de « photos »', public.t_try($$insert into storage.objects (bucket_id, name) values ('autre', 'x')$$), 'refusé');
-- Une période : à payer, payée, deux séances, puis une nouvelle à payer
create temp view p as select plan_id, paid_at is not null as paid, ends_on - starts_on as days, auto, (select count(*) from public.attendances a where a.period_id = x.id) as used from public.periods x order by created_at desc;
select public.t_is('première période à payer', (select string_agg(paid::text, ',') from p), 'false');
select public.set_paid('00000000-0000-4000-8000-0000000000aa', true);
select public.t_is('payée pour un mois', (select paid and days between 27 and 30 from p)::text, 'true');
select public.set_present('00000000-0000-4000-8000-0000000000aa', true); select public.set_present('00000000-0000-4000-8000-0000000000aa', true);
select public.t_is('une présence par jour', (select used from p)::text, '1');
select public.set_paid('00000000-0000-4000-8000-0000000000aa', false);
select public.t_is('paiement annulé', (select string_agg(paid::text, ',') from p), 'false');
select public.set_paid('00000000-0000-4000-8000-0000000000aa', true);
select public.t_is('équipe voit les comptes vérifiés, sans elle-même', (select string_agg(email, ',' order by email) from public.accounts()), 'A@b.ca,autre@b.ca');
reset role;
update public.attendances set held_on = held_on - 1; insert into public.attendances select id, public.today() - 2 from public.periods;
set role authenticated;
select public.set_present('00000000-0000-4000-8000-0000000000aa', true);
select public.t_is('plus de séance : nouvelle période à payer', (select string_agg(paid::text || auto::text || used::text, ',') from p), 'falsetrue1,truefalse2');
select public.set_present('00000000-0000-4000-8000-0000000000aa', false);
select public.t_is('présence retirée : la période ouverte disparaît', (select count(*) from p)::text, '1');
reset role; set role service_role;
select public.t_is('rappel : plus de séance', (select string_agg(reason, ',') from public.due_periods()), 'epuise');
update public.periods set reminded_at = now();
select public.t_is('un seul rappel par période', (select count(*) from public.due_periods())::text, '0');
select public.t_is('membre choisit un autre forfait', (public.choose_plan('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000aa', 'trimestriel', 'Trimestriel', 130, 12, 3) is not null)::text, 'true');
select public.t_is('forfait d''une autre personne', (public.choose_plan('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000aa', 'x', 'x', 0, 1, 0) is null)::text, 'true');
select public.mark_paid((select id from public.periods order by created_at desc limit 1), 'stripe');
select public.t_is('forfait déjà en cours', (public.choose_plan('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000aa', 'x', 'x', 0, 1, 0) is null)::text, 'true');
reset role; set role authenticated;
select public.t_is('historique des forfaits', (select string_agg(plan_id, ',') from p), 'trimestriel,mensuel');
do $$ begin perform public.set_paid('00000000-0000-4000-8000-0000000000aa', false); insert into public.t_result values (false, 'annuler un paiement Stripe'); exception when raise_exception then insert into public.t_result values (true, 'annuler un paiement Stripe : refusé'); end $$;
select public.t_is('équipe supprime une fiche', public.t_try('delete from public.registrations'), '1');
reset role;
-- 5. Limite d'envois
set role service_role;
select public.t_is('30 envois permis sur 35', (select count(*) from generate_series(1, 35) where public.allow_registration('abc'))::text, '30');
select public.t_is('autre adresse permise', public.allow_registration('def')::text, 'true');
select public.t_is('150 envois par jour en tout', (select count(*) from generate_series(1, 200) i where public.allow_registration('ip' || i))::text, '119');
reset role;

select case when ok then '✓ ' else '✗ ' end || label from public.t_result;
do $$ begin if exists (select 1 from public.t_result where not ok) then raise exception 'des droits sont incorrects'; end if; end $$;
