import { expect, test } from '@playwright/test';
import { advance, answerAll, fillContact, next, register } from './helpers';

test('on ne peut pas passer une étape incomplète, et chaque manque est montré', async ({ page }) => {
  await page.goto('/');
  await page.locator('#inscription').scrollIntoViewIfNeeded();
  await page.locator('p-datepicker').first().waitFor();
  await next(page);
  await expect(page.getByText('Il manque 5 réponses')).toBeVisible();
  await expect(page.locator('#name')).toBeFocused();
  await expect(page.locator('#name')).toHaveAttribute('aria-invalid', 'true');
  await fillContact(page);
  await expect(page.getByText(/Il manque/)).toHaveCount(0);
  await advance(page);
  await next(page);
  await expect(page.getByText('Il manque 4 réponses')).toBeVisible();
});

test('une blessure doit être précisée, et les réponses restent quand on revient ou change de langue', async ({ page }) => {
  await page.goto('/');
  await fillContact(page); await advance(page);
  await answerAll(page); await advance(page);
  await answerAll(page, 'oui'); await next(page);
  await expect(page.getByText('Il manque 1 réponse, indiquée')).toBeVisible();
  await page.locator('#injuryDetails').fill('Genou droit');
  await page.getByRole('button', { name: 'Précédent' }).click();
  await page.locator('app-lang-switch a').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('Teva Exemple');
  await expect(page.locator('#birthDate')).toHaveValue('1992-05-14');
});

test('inscription complète', async ({ page }) => {
  await page.goto('/');
  await register(page);
  await page.getByRole('button', { name: 'Faire une autre inscription' }).click();
  await expect(page.getByLabel('Nom et prénom')).toHaveValue('');
});

test('le calendrier s’ouvre et donne une date', async ({ page }) => {
  await page.goto('/');
  await page.locator('#inscription').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Ouvrir le calendrier, Date de naissance' }).click();
  await page.locator('.p-datepicker-panel').getByText('15', { exact: true }).click();
  await expect(page.locator('#birthDate')).toHaveValue('2000-01-15');
});
