# ‘Ori Tahiti Tāne Montréal

Site d'une seule page du collectif masculin de danse tahitienne à Montréal : présentation, galerie, forfaits, inscription avec questionnaire de santé, et mode édition pour l'équipe. En français par défaut, en anglais sous `/en/`.

- **Site** : Angular 21, PrimeNG 21 (calendrier et grille, licence MIT), écrit en HTML dès la construction pour Google et les IA. Hébergé sur GitHub Pages.
- **Serveur** : Supabase, région Canada (Central), pour le contenu modifié, les photos, les inscriptions et la connexion de l'équipe.

## Essayer

```bash
npm ci
npm run demo        # version d'essai : tout reste dans le navigateur, mot de passe « fenua »
```

## Vérifier

```bash
npm run lint
npm test                              # règles de l'inscription et fonction du serveur
npm run test:db                       # droits d'accès, sur un Postgres temporaire
npm run build && npm run build:demo
npx playwright install chromium && npm run test:e2e
```

## Organisation

```
src/app/ui/            Atomic Design : atoms, molecules, organisms, pages
src/app/edit-mode/     mode édition, chargé seulement quand l'équipe l'ouvre
src/app/core/          contenu, langues, lien avec le serveur, référencement
src/config/            réglages publics (adresse du site, adresse Supabase)
supabase/functions/    fonctions « register » (inscription), « member » (choix d'un forfait) et « reminders » (rappels) ; _shared contient les règles communes au site et au serveur
supabase/migrations/   tables et droits d'accès
index.html, logo.png, photo_nous_2.png   ancien site, à supprimer une fois le nouveau en ligne
```

## Mettre en ligne la première fois

État au 30 décembre 2026 : projet `site-ori-tahiti-canada` (`abfhoywswdvchpltpgnt`), tables et fonctions installées, site relié (étapes 1, 2 en partie, et 5). La migration a été appliquée sans la CLI : avant un premier `db push`, comparer avec `supabase migration list`. Restent les réglages de connexion et de courriel (`config push`), le secret, le compte de l'équipe et GitHub Pages.

1. **Créer le projet Supabase** sur [supabase.com](https://supabase.com), région **Canada (Central)**.
2. **Installer les tables et la fonction**, avec la [CLI Supabase](https://supabase.com/docs/guides/local-development/cli/getting-started) :
   ```bash
   supabase link --project-ref <référence>
   supabase db push
   SMTP_PASS='...' supabase config push
   supabase functions deploy register member reminders
   ```
3. **Donner le mot de passe des courriels à la fonction** (jamais dans le dépôt) :
   ```bash
   supabase secrets set SMTP_PASS=...
   ```
   Les autres réglages ont une valeur par défaut dans `supabase/functions/_shared/server.ts` : `ALLOWED_ORIGINS`, `SITE_URL`, `SMTP_HOST`, `SMTP_USER`, `MAIL_FROM`.
   `SMTP_PASS` est un [mot de passe d'application Google](https://support.google.com/accounts/answer/185833), qui demande la validation en deux étapes. Un autre service convient aussi. Le serveur de courriel doit accepter le port 465, car Supabase bloque les ports 25 et 587.
4. **Créer le compte de l'équipe** : tableau de bord, *Authentication → Users → Add user*, puis dans l'éditeur SQL :
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = '...';
   ```
   *Allow new users to sign up* et *Confirm email* restent activés, pour les comptes des membres. Activer *Require current password* dans les réglages du mot de passe (*Authentication*).
5. **Relier le site** : écrire l'adresse du projet et la clé **publishable** dans `src/config/site.config.ts`.
   *Solution provisoire (30 décembre 2026)* : les machines de GitHub Actions ne démarrent pas, donc `docs/` contient une copie construite du site (`npm run build`, puis `dist/browser` copié dans `docs/`), avec *Settings → Pages → Deploy from a branch → main, /docs*. Supprimer `docs/` une fois l'étape 6 faite.
6. **Changer la source de GitHub Pages** : *Settings → Pages → Source → GitHub Actions*, puis lancer « Mise en ligne » dans l'onglet *Actions*. Tant que l'étape 5 n'est pas faite, rien n'est publié et l'ancien site reste en place.
7. **Première connexion** : bouton « Administration » en bas du site. Le mot de passe, puis un code QR à scanner avec une application d'authentification. Le faire tout de suite après l'étape 4.

## Brancher plus tard

- **Stripe** : `supabase/functions/member/handler.ts` renvoie `url: null`. Y créer une session Checkout et renvoyer son adresse, puis ajouter une fonction qui vérifie la signature des avis de Stripe et appelle `mark_paid(period, 'stripe')`. Le site ouvre déjà l'adresse reçue. D'ici là, le choix est noté et la personne règle au cours ; seule la version d'essai simule un paiement réussi.
- **Google** : créer un identifiant OAuth dans Google Cloud (adresse de retour `https://<référence>.supabase.co/auth/v1/callback`), le donner à *Authentication → Providers → Google*. Le bouton apparaît tout seul.

## Courriels et adresse

Les avis d'inscription arrivent à `oritahititane.mtl@gmail.com`. Pour changer : mode édition, bouton « Courriels ». L'adresse des cours se modifie en cliquant dessus dans le pied de page, et la carte suit.

## Sécurité et vie privée

- Le mode édition demande un mot de passe **et** un code à 6 chiffres. La base de données vérifie les deux à chaque lecture et à chaque changement. La session se ferme après 30 minutes sans activité.
- Le site public peut envoyer une inscription, jamais en lire une. Les courriels ne contiennent aucune réponse de santé.
- Une inscription garde le prix, les conditions et les questions tels qu'ils étaient affichés ce jour-là.
- Contre les robots : champ piège, réponses revérifiées par le serveur, 30 envois par heure et par connexion, 150 par jour en tout. Après 20 inscriptions en 24 heures, l'équipe ne reçoit plus d'avis, et une même adresse reçoit au plus 3 confirmations : la boîte de courriel ne déborde pas.
- Comptes des membres : un compte retrouve les inscriptions faites avec le même courriel, une fois ce courriel vérifié. Il montre les forfaits, les paiements et les présences, jamais le questionnaire de santé. L'équipe voit les comptes et peut envoyer un code de mot de passe, rien de plus.
- Forfaits : chaque paiement ouvre une période (séances et durée réglées dans le panneau du forfait). « Payé » redevient à payer tout seul quand il n'y a plus de séance ou que la date est passée. Le bouton « Présent » retire une séance.
- Rappels : chaque matin, la base appelle « reminders ». Une seule fois par période : 3 jours sans paiement, plus de séance, ou période finie.
- Copie vers Google Sheets : mode édition, « Inscriptions », « Copier pour Google Sheets », puis coller dans une feuille. Les réponses de santé et la date de naissance n'y sont pas. La feuille ne se met pas à jour toute seule.
- Mot de passe oublié : bouton dans la fenêtre de connexion. Un code arrive par courriel, puis le code du téléphone est demandé. Pour le changer : mode édition, bouton « Mot de passe ».
- Téléphone perdu : dans le tableau de bord Supabase, retirer le facteur MFA du compte, puis se reconnecter.
- Le mode édition garde les 50 dernières versions du contenu dans `site_content_history`.

- Deux personnes peuvent modifier le site, mais pas en même temps : la deuxième est prévenue et n'écrase rien.

## Entretien

La mise en ligne repart chaque nuit pour que Google lise les textes et les prix à jour. GitHub coupe cette tâche après 60 jours sans changement dans le dépôt : la réactiver dans *Actions → Mise en ligne → Enable workflow*. Les visiteurs, eux, voient toujours le contenu à jour.

## Crédits

Photos d'origine : République de Corée (KOREA.NET) et Eric Beugnot, Wikimedia Commons, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.fr). La fenêtre « Conditions du site » crédite automatiquement les photos encore utilisées : la licence l'exige, ne pas la retirer.
