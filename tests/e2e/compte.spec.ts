import { type Page, expect, test } from '@playwright/test';
import { login, register } from './helpers';

const open = async (page: Page) => { await page.locator('header').getByRole('button', { name: /Se connecter|Mon compte/ }).click(); return page.getByRole('dialog'); };
const signIn = async (page: Page, email: string) => {
  const box = await open(page);
  await box.getByLabel('Courriel').fill(email);
  await box.getByLabel('Mot de passe', { exact: true }).fill('fenua');
  await box.getByRole('button', { name: 'Se connecter' }).click();
  return box;
};

test('créer un compte, retrouver son inscription, payer, et l’équipe voit le paiement', async ({ page }) => {
  await page.goto('/');
  await register(page);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  const box = page.getByRole('dialog');
  await box.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(box.getByRole('heading', { name: 'Créer mon compte' })).toBeVisible();
  await box.getByLabel('Courriel').fill('Teva@exemple.ca');
  await box.getByLabel('Mot de passe', { exact: true }).fill('lance de guerrier');
  await box.getByRole('button', { name: 'Créer mon compte' }).click();
  await box.getByLabel(/code/i).fill('000000');
  await box.getByRole('button', { name: 'Continuer' }).click();
  await expect(box.getByRole('alert')).not.toBeEmpty();
  await box.getByLabel(/code/i).fill('123456');
  await box.getByRole('button', { name: 'Continuer' }).click();
  await expect(box.getByRole('heading', { name: 'Teva Exemple' })).toBeVisible();
  await expect(box.locator('.tag').first()).toHaveText('À payer');
  await box.getByRole('button', { name: /^Payer 50/ }).click();
  await box.getByRole('button', { name: /Simuler/ }).click();
  await expect(box.locator('.tag').first()).toHaveText('Payé');
  await expect(box.locator('.count b')).toHaveText('4');
  await box.getByRole('button', { name: 'Fermer' }).click();
  // Toujours connecté après un rechargement
  await page.reload();
  await expect(page.locator('header').getByRole('button', { name: 'Mon compte' })).toBeVisible();
  await login(page);
  await expect(page.getByRole('button', { name: /^Paiements/ })).toHaveText(/nouveau/);
  await page.getByRole('button', { name: /^Paiements/ }).click();
  await expect(page.getByRole('row', { name: /Teva Exemple.*50\s\$.*En ligne/ })).toBeVisible();
});

test('un forfait en cours ne se paie pas deux fois, et l’historique montre le changement', async ({ page }) => {
  await page.goto('/');
  const box = await signIn(page, 'exemple2@exemple.ca');
  await expect(box.locator('.count b')).toHaveText('2');
  await expect(box.getByRole('button', { name: /^Payer/ })).toHaveCount(0);
  await box.getByRole('button', { name: 'Historique des forfaits' }).click();
  const past = page.getByRole('dialog', { name: 'Historique des forfaits' });
  await expect(past.locator('li')).toHaveCount(2);
  // Seul l'historique défile
  await page.setViewportSize({ width: 1000, height: 300 });
  const at = () => page.evaluate(() => [scrollY, document.querySelector('dialog')?.scrollTop, document.querySelector('dialog.past')?.scrollTop]);
  const before = await at();
  await past.hover();
  await page.mouse.wheel(0, 900);
  await expect.poll(async () => (await at())[2]).toBeGreaterThan(0);
  await page.mouse.move(5, 5);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(400);
  expect((await at()).slice(0, 2)).toEqual(before.slice(0, 2));
  // Un clic à côté ferme l'historique, et garde le compte ouvert
  await page.mouse.click(5, 5);
  await expect(past).toBeHidden();
  await expect(box.getByRole('heading', { name: 'Mon compte' })).toBeVisible();
  await box.getByRole('button', { name: /connecter/ }).click();
  await expect(box.getByLabel('Courriel')).toBeVisible();
});

test('Google simulé, puis passer de la séance découverte au forfait mensuel', async ({ page }) => {
  await page.goto('/');
  const box = await open(page);
  await box.getByRole('button', { name: /Google/ }).click();
  await expect(box.locator('.tag').first()).toHaveText('Plus de séance');
  await box.getByText('Forfait mensuel').click();
  await box.getByRole('button', { name: /^Payer 50/ }).click();
  await box.getByRole('button', { name: /Simuler/ }).click();
  await expect(box.locator('.count b')).toHaveText('4');
});

test('mot de passe oublié, puis changer de courriel', async ({ page }) => {
  await page.goto('/?compte');
  const box = page.getByRole('dialog');
  await box.getByLabel('Courriel').fill('exemple4@exemple.ca');
  await box.getByLabel('Mot de passe', { exact: true }).fill('mauvais');
  await box.getByRole('button', { name: 'Se connecter' }).click();
  await expect(box.getByRole('alert')).not.toBeEmpty();
  await box.getByRole('button', { name: /oublié/ }).click();
  await box.getByRole('button', { name: /code/ }).click();
  await box.getByLabel(/code/i).fill('123456');
  await box.getByRole('button', { name: 'Continuer' }).click();
  await box.getByLabel('Nouveau mot de passe', { exact: true }).fill('nouvelle lance verte');
  await box.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(box.getByRole('heading', { name: 'James (exemple)' })).toBeVisible();
  await box.getByRole('button', { name: 'Courriel et mot de passe' }).click();
  await box.locator('input[type=email]').fill('nouveau@exemple.ca');
  await box.getByRole('button', { name: /courriel/ }).click();
  await box.getByLabel(/code/i).fill('123456');
  await box.getByRole('button', { name: 'Continuer' }).click();
  await expect(box.getByRole('heading', { name: 'James (exemple)' })).toBeVisible();
  await box.getByRole('button', { name: 'Fermer' }).click();
  await expect.poll(() => new URL(page.url()).search).toBe('');
});
