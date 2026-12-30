import AxeBuilder from '@axe-core/playwright';
import { type Page, expect, test } from '@playwright/test';
import { advance, answerAll, fillContact, login, next, register } from './helpers';

const check = async (page: Page, label: string) => {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(r.violations.map(v => `${label} : ${v.id} : ${v.nodes.slice(0, 4).map(n => n.target.join(' ') + ' ' + (n.any[0]?.message ?? '')).join(' | ')}`)).toEqual([]);
};

test('la page, en français et en anglais', async ({ page }) => {
  await page.goto('/');
  await page.locator('#inscription').scrollIntoViewIfNeeded();
  await page.locator('p-datepicker').first().waitFor();
  await check(page, 'fr');
  await page.getByRole('button', { name: 'Conditions du site' }).click();
  await check(page, 'conditions');
  await page.keyboard.press('Escape');
  await page.locator('app-lang-switch a').click();
  await check(page, 'en');
});
test('le formulaire, ses erreurs, ses étapes et le calendrier', async ({ page }) => {
  await page.goto('/');
  await page.locator('#inscription').scrollIntoViewIfNeeded();
  await page.locator('p-datepicker').first().waitFor();
  await next(page);
  await check(page, 'erreurs');
  await fillContact(page); await advance(page); await check(page, 'santé');
  await answerAll(page); await advance(page); await answerAll(page, 'oui'); await page.locator('#injuryDetails').fill('Dos'); await advance(page); await answerAll(page); await advance(page);
  await check(page, 'confirmation');
  await page.getByRole('button', { name: 'Ouvrir le calendrier, Date' }).click();
  await page.locator('.p-datepicker-panel').waitFor();
  await check(page, 'calendrier');
});
test('la galerie et le mode édition', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Voir les 7 photos' }).click();
  await check(page, 'galerie');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Administration' }).click();
  await page.getByLabel('Mot de passe', { exact: true }).waitFor();
  await check(page, 'connexion');
  await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click();
  await check(page, 'oubli');
  await page.getByRole('button', { name: 'Fermer' }).click();
  await login(page);
  await check(page, 'barre');
  await page.locator('[data-edit="text:hero.lead"]').click();
  await check(page, 'panneau texte');
  await page.locator('[data-edit="photo:raatira"]').click();
  await check(page, 'panneau photo');
  await page.getByRole('button', { name: 'Mot de passe', exact: true }).click();
  await check(page, 'panneau mot de passe');
  await page.getByRole('button', { name: 'Inscriptions' }).click();
  await page.getByText('Manutea (exemple)').waitFor();
  await check(page, 'inscriptions');
});
test('les réponses dépliées', async ({ page }) => {
  await page.goto('/');
  await register(page);
  await login(page);
  await page.getByRole('button', { name: 'Inscriptions' }).click();
  await page.getByRole('button', { name: 'Ouvrir la fiche de Teva Exemple' }).click();
  await page.getByText('Réponses de Teva Exemple').waitFor();
  await check(page, 'réponses');
});
test('le compte d’un membre et les paiements', async ({ page }) => {
  await page.goto('/?compte');
  const box = page.getByRole('dialog');
  await box.getByLabel('Courriel').waitFor();
  await check(page, 'connexion membre');
  await box.getByRole('button', { name: /Google/ }).click();
  await box.getByRole('button', { name: 'Historique des forfaits' }).click();
  await check(page, 'historique');
  await page.keyboard.press('Escape');
  await check(page, 'mon compte');
  await box.getByRole('button', { name: 'Courriel et mot de passe' }).click();
  await check(page, 'réglages');
  await box.getByRole('button', { name: 'Fermer' }).click();
  await login(page);
  await page.getByRole('button', { name: /^Paiements/ }).click();
  await page.getByText('exemple2@exemple.ca').first().waitFor();
  await check(page, 'paiements');
});
