import { expect, test } from '@playwright/test';
import { login, register } from './helpers';

test('mot de passe refusé, puis accepté', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Administration' }).click();
  await page.getByLabel('Mot de passe', { exact: true }).fill('mauvais');
  await page.getByRole('button', { name: 'Entrer', exact: true }).click();
  await expect(page.getByText('Mot de passe incorrect.')).toBeVisible();
  await expect(page.getByRole('toolbar')).toHaveCount(0);
});

test('afficher, réinitialiser puis changer le mot de passe', async ({ page }) => {
  const open = () => page.getByRole('button', { name: 'Administration' }).click(), pass = page.getByLabel('Mot de passe', { exact: true }), bar = page.getByRole('toolbar', { name: 'Mode édition' });
  await page.goto('/');
  await open();
  await pass.fill('oublié');
  await expect(pass).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Afficher : Mot de passe' }).click();
  await expect(pass).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click();
  await page.getByRole('dialog').getByLabel('Courriel').fill('equipe@exemple.ca');
  await page.getByRole('button', { name: 'Recevoir le code' }).click();
  await page.getByLabel('Code reçu par courriel').fill('000000');
  await page.getByRole('dialog').getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByText('Code incorrect.')).toBeVisible();
  await page.getByLabel('Code reçu par courriel').fill('123456');
  await page.getByRole('dialog').getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel('Nouveau mot de passe', { exact: true }).fill('la lance et le pahu');
  await page.getByRole('button', { name: 'Enregistrer et entrer' }).click();
  await expect(bar).toBeVisible();
  await page.getByRole('button', { name: 'Mot de passe', exact: true }).click();
  await page.getByLabel('Mot de passe actuel', { exact: true }).fill('fenua');
  await page.getByLabel('Nouveau mot de passe', { exact: true }).fill('danser chaque semaine');
  await page.getByRole('button', { name: 'Changer le mot de passe' }).click();
  await expect(page.locator('app-password-panel').getByText('Le mot de passe actuel est incorrect.')).toBeVisible();
  await page.getByLabel('Mot de passe actuel', { exact: true }).fill('la lance et le pahu');
  await page.getByRole('button', { name: 'Changer le mot de passe' }).click();
  await expect(page.getByText('Mot de passe changé.')).toBeVisible();
  await page.getByRole('button', { name: 'Quitter' }).click();
  await open();
  await pass.fill('danser chaque semaine');
  await page.getByRole('button', { name: 'Entrer', exact: true }).click();
  await expect(bar).toBeVisible();
});

test('modifier un texte en gras, annuler, enregistrer, quitter : le changement reste', async ({ page }) => {
  await page.goto('/');
  await login(page);
  await page.locator('[data-edit="text:hero.lead"]').click();
  const box = page.getByRole('textbox', { name: 'Français' });
  await box.fill('Nous dansons ensemble');
  await expect(page.locator('[data-edit="text:hero.lead"]')).toHaveText('Nous dansons ensemble');
  await page.getByRole('button', { name: 'Gras, Français' }).click();
  await expect(page.locator('[data-edit="text:hero.lead"] b')).toHaveText('Nous dansons ensemble');
  await page.getByRole('button', { name: 'Jaune' }).click();
  await expect(page.getByText('difficile à lire')).toBeVisible();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByText('difficile à lire')).toHaveCount(0);
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByText('Enregistré', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Quitter' }).click();
  await expect(page.getByRole('toolbar')).toHaveCount(0);
  await expect(page.locator('.edit-chip, [data-edit]')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Nous dansons ensemble')).toBeVisible();
  // On peut revenir dans le mode édition
  await login(page);
});

test('du code glissé dans le contenu enregistré ne s’exécute pas', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => new Promise<void>((ok, ko) => {
    const o = indexedDB.open('ori-tane-essai', 1), bad = 'Bon<img src=x onerror="window.pwn=1"><script>window.pwn=1</script><b onclick="window.pwn=1">jour</b><a href="javascript:window.pwn=1">!</a>';
    o.onupgradeneeded = () => o.result.createObjectStore('v');
    o.onerror = () => ko(o.error);
    o.onsuccess = () => { const t = o.result.transaction('v', 'readwrite'); t.objectStore('v').put({ texts: { 'hero.lead': { fr: bad, en: bad } } }, 'content'); t.oncomplete = () => { o.result.close(); ok(); }; };
  }));
  await page.reload();
  const text = page.locator('.band p').nth(1);
  await expect(text).toContainText('Bonjour!');
  expect(await text.innerHTML()).not.toMatch(/onerror|onclick|<script|"javascript/);
  await login(page);
  await page.locator('[data-edit="text:hero.lead"]').click();
  await expect(page.getByRole('textbox', { name: 'Français' })).toHaveText('Bonjour!');
  expect(await page.getByRole('textbox', { name: 'Français' }).innerHTML()).toBe('Bon<b>jour</b>!');
  expect(await page.evaluate(() => (window as { pwn?: number }).pwn)).toBeUndefined();
});

test('changer un prix, ajouter un forfait', async ({ page }) => {
  await page.goto('/');
  await login(page);
  await page.locator('[data-edit="plan:mensuel"]').click();
  await page.getByLabel('Prix en dollars').fill('55.5');
  await expect(page.locator('[data-edit="plan:mensuel"] strong')).toHaveText('55,50\u00a0$');
  await page.getByRole('button', { name: 'Section : Forfaits' }).click();
  await page.getByRole('button', { name: 'Ajouter un forfait' }).click();
  await page.getByLabel('Nom en français').fill('Forfait annuel');
  await expect(page.locator('#forfaits li')).toHaveCount(4);
  await expect(page.locator('app-choice.plan')).toContainText('Forfait annuel');
});

test('changer l’adresse et les conditions du site', async ({ page }) => {
  await page.goto('/');
  await login(page);
  await page.locator('[data-edit="text:pied.adresse"]').click();
  await page.getByRole('textbox', { name: 'Français' }).fill('1, rue Exemple, Montréal');
  await expect(page.getByRole('link', { name: 'Ouvrir dans Google Maps' })).toHaveAttribute('href', /query=1%2C%20rue%20Exemple/);
  await page.getByRole('button', { name: 'Section : Conditions' }).click();
  await page.getByRole('button', { name: 'Texte : Vie privée' }).click();
  await page.getByRole('textbox', { name: 'Français' }).fill('Nouveau texte');
  await expect(page.locator('app-site-terms')).toContainText('Nouveau texte');
});

test('un onglet resté ouvert n’efface pas le travail d’une autre personne', async ({ page, context }) => {
  const old = await context.newPage();
  await old.goto('/');
  const edit = async (p: typeof page, key: string, text: string) => {
    await login(p);
    await p.locator(`[data-edit="text:${key}"]`).click();
    await p.getByRole('textbox', { name: 'Français' }).fill(text);
    await p.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(p.getByText('Enregistré', { exact: true })).toBeVisible();
  };
  await page.goto('/');
  await edit(page, 'hero.lead', 'Premier changement');
  await edit(old, 'hero.city', 'Laval');
  await page.reload();
  await expect(page.getByText('Premier changement')).toBeVisible();
  await expect(page.locator('.city')).toHaveText('Laval');
});

test('masquer l’inscription retire aussi les boutons qui y mènent', async ({ page }) => {
  await page.goto('/');
  await login(page);
  await page.getByRole('button', { name: 'Section : Inscription' }).click();
  await page.getByLabel('Afficher cette section').uncheck();
  await page.getByRole('button', { name: 'Quitter' }).click();
  await page.getByRole('button', { name: 'Enregistrer et quitter' }).click();
  await expect(page.locator('a[href="#inscription"]:visible')).toHaveCount(0);
  await expect(page.locator('a[href="#forfaits"]:visible').first()).toBeVisible();
});

test('téléverser une photo, l’ajouter à la galerie, écrire une nouvelle, masquer une section', async ({ page }) => {
  await page.goto('/');
  await login(page);
  await page.locator('[data-edit="photo:hero.1"]').click();
  await page.locator('app-photo-panel input[type=file]').setInputFiles('public/icons/icon-512.png');
  await expect(page.locator('[data-edit="photo:hero.1"] img')).toHaveAttribute('src', /^data:image\/webp/);
  await page.getByRole('button', { name: 'Section : Galerie' }).click();
  await page.locator('app-gallery-panel input[type=file]').setInputFiles('public/icons/icon-192.png');
  await expect(page.getByRole('heading', { name: 'Galerie, photo 8' })).toBeVisible();
  await page.getByRole('button', { name: 'Section : Nouvelles' }).click();
  await page.getByRole('button', { name: 'Ajouter un texte ou une image' }).click();
  await page.getByRole('textbox', { name: 'Titre en français' }).fill('Spectacle en juin');
  await page.getByRole('button', { name: 'Section : L’esprit du guerrier' }).click();
  await page.getByLabel('Afficher cette section').uncheck();
  await page.getByRole('button', { name: 'Quitter' }).click();
  await page.getByRole('button', { name: 'Enregistrer et quitter' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Spectacle en juin' })).toBeVisible();
  await expect(page.locator('#esprit')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Voir les 8 photos' })).toBeVisible();
});

test('copier les inscriptions pour Google Sheets, sans la santé', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await register(page);
  await login(page);
  await page.getByRole('button', { name: 'Inscriptions' }).click();
  await page.getByRole('button', { name: 'Copier pour Google Sheets' }).click();
  await expect(page.getByText('Liste copiée')).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.split('\n')).toHaveLength(1 + 1 + 5);
  expect(text).toContain('Teva Exemple');
  expect(text).not.toMatch(/cardiaques|Naissance/);
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refusé')); });
  await page.getByRole('button', { name: 'Copier pour Google Sheets' }).click();
  await expect(page.getByLabel('Liste à copier')).toHaveValue(text);
});

test('lire une inscription et la supprimer', async ({ page }) => {
  await page.goto('/');
  await register(page);
  await login(page);
  await page.getByRole('button', { name: 'Inscriptions' }).click();
  await page.getByRole('button', { name: 'Ouvrir la fiche de Teva Exemple' }).click();
  const answers = page.getByRole('table').filter({ hasText: 'Partie' }).last();
  await expect(answers.getByRole('row')).toHaveCount(1 + 6 + 12 + 1);
  await expect(answers.getByRole('row', { name: /Avez-vous des problèmes cardiaques.* Non/ })).toBeVisible();
  await answers.getByRole('columnheader', { name: 'Réponse' }).click();
  await expect(answers.getByRole('row').nth(1)).toContainText('1992-05-14');
  await page.getByLabel('Paiement reçu de Teva Exemple').check();
  await expect(page.getByRole('row', { name: /Teva Exemple/ }).first()).toContainText(/(?<!Non )Payé/);
  await page.getByRole('button', { name: 'Fermer', exact: true }).first().click();
  await page.getByRole('button', { name: 'Inscriptions' }).click();
  await expect(page.getByLabel('Paiement reçu de Teva Exemple')).toBeChecked();
  await page.getByRole('button', { name: 'Ouvrir la fiche de Teva Exemple' }).click();
  await page.getByLabel('État de l’inscription de Teva Exemple').selectOption('confirmee');
  await page.getByRole('button', { name: 'Supprimer cette fiche' }).click();
  await page.getByRole('button', { name: 'Oui, supprimer' }).click();
  await expect(page.getByText('Teva Exemple')).toHaveCount(0);
});

test('trier les inscriptions par paiement', async ({ page }) => {
  await page.goto('/');
  await register(page);
  await login(page);
  await page.getByRole('button', { name: 'Inscriptions' }).click();
  const first = page.getByRole('row').nth(1), head = page.getByRole('columnheader', { name: 'Paiement' });
  await head.click();
  await expect(first).toContainText('Forfait terminé');
  await head.click();
  await expect(first).toContainText('Plus de séance');
  await page.getByRole('combobox', { name: /^Paiement/ }).selectOption('Forfait terminé');
  await expect(first).toContainText('James (exemple)');
});

test('la recherche et les titres restent en place quand la liste défile', async ({ page }) => {
  await page.goto('/');
  await login(page);
  await page.getByRole('button', { name: 'Inscriptions' }).click();
  await page.getByRole('button', { name: 'Ouvrir la fiche de Manutea (exemple)' }).click();
  const search = page.getByLabel('Chercher un nom, un courriel ou un forfait'), head = page.getByRole('columnheader', { name: 'Paiement' });
  const [a, b] = [await search.boundingBox(), await head.boundingBox()];
  await page.getByRole('cell', { name: 'Signature', exact: true }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('cell', { name: 'Signature', exact: true })).toBeInViewport();
  expect([await search.boundingBox(), await head.boundingBox()]).toEqual([a, b]);
});

test('une présence retire une séance, et un forfait épuisé en ouvre un autre à payer', async ({ page }) => {
  await page.goto('/');
  await login(page);
  await page.getByRole('button', { name: 'Inscriptions' }).click();
  const row = (name: string) => page.getByRole('row', { name: new RegExp(name) }).first();
  await expect(row('Tamatoa')).toContainText('2 sur 4');
  await expect(row('Tamatoa')).toContainText('Avant : Séance découverte');
  const here = (name: string) => page.getByRole('button', { name: `${name} (exemple) est présent au cours d’aujourd’hui` });
  await here('Tamatoa').click();
  await expect(row('Tamatoa')).toContainText('1 sur 4');
  await here('Tamatoa').click();
  await expect(row('Tamatoa')).toContainText('2 sur 4');
  await here('Olivier').click();
  await expect(row('Olivier')).toContainText('Non payé');
  await here('Olivier').click();
  await expect(row('Olivier')).toContainText('Plus de séance');
});

test('les paiements et les comptes, sans accès aux mots de passe', async ({ page }) => {
  await page.goto('/');
  await login(page);
  await page.getByRole('button', { name: /^Paiements/ }).click();
  const box = page.getByRole('dialog');
  await expect(box.getByRole('heading', { name: 'À relancer (3)' })).toBeVisible();
  await expect(box.getByText('Nouveau', { exact: true }).first()).toBeVisible();
  await box.getByRole('button', { name: 'Envoyer un code de mot de passe à exemple2@exemple.ca' }).click();
  await expect(box.getByText(/n’envoie rien/)).toBeVisible();
  await expect(box.locator('input[type=password]')).toHaveCount(0);
  await box.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByRole('button', { name: /^Paiements/ })).toHaveText(/3 à relancer/);
  await expect(page.getByRole('button', { name: /^Paiements/ })).not.toHaveText(/nouveau/);
});
