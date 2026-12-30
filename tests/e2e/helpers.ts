import { type Page, expect } from '@playwright/test';

export const next = (p: Page) => p.getByRole('button', { name: /^(Continuer|Continue)$/ }).click();

/** Continue, et attend que l'étape suivante soit affichée. */
export async function advance(p: Page) {
  const step = p.locator('.steps [aria-current=step]'), before = await step.textContent();
  await next(p);
  await expect(step).not.toHaveText(before ?? '');
}

export async function fillContact(p: Page) {
  await p.locator('#inscription').scrollIntoViewIfNeeded();
  await p.getByLabel('Nom et prénom').fill('Teva Exemple');
  await p.locator('p-datepicker #birthDate').fill('1992-05-14');
  await p.locator('#birthDate').press('Tab');
  await p.getByLabel('Téléphone (en cas d’urgence)').fill('514 555-0123');
  await p.locator('#email').fill('teva@exemple.ca');
  await p.locator('app-choice.plan').getByText('Forfait mensuel').click();
}
export async function answerAll(p: Page, value = 'non') {
  for (const r of await p.locator('fieldset:not([hidden]) app-choice').all()) await r.locator(`input[value=${value}]`).check({ force: true });
}
export async function register(p: Page) {
  await fillContact(p); await advance(p);
  await answerAll(p); await advance(p);
  await answerAll(p); await advance(p);
  await answerAll(p); await advance(p);
  for (const id of ['accurate', 'terms', 'consent']) await p.locator(`#${id}`).check();
  await p.locator('#signature').fill('Teva Exemple');
  await p.getByRole('button', { name: 'Envoyer mon inscription' }).click();
  await expect(p.getByText('Inscription reçue')).toBeVisible();
}
export async function login(p: Page) {
  await p.getByRole('button', { name: 'Administration' }).click();
  await p.getByLabel('Mot de passe', { exact: true }).fill('fenua');
  await p.getByRole('button', { name: 'Entrer', exact: true }).click();
  await expect(p.getByRole('toolbar', { name: 'Mode édition' })).toBeVisible();
}
