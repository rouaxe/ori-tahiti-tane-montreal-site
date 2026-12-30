import { expect, test } from '@playwright/test';
import { login } from './helpers';

test('un clic à côté ferme chaque fenêtre, sélectionner un texte ne ferme rien', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('dialog'), outside = () => page.mouse.click(4, 400);
  const names = ['Se connecter', 'Voir les 7 photos', 'Conditions du site', 'Administration'];
  for (const name of names) {
    await page.getByRole('button', { name }).first().click();
    await expect(box).toBeVisible();
    await box.locator('h2, button').first().click({ trial: true });
    const r = (await box.boundingBox())!;
    await page.mouse.move(r.x + r.width / 2, r.y + 12); await page.mouse.down(); await page.mouse.move(4, 400); await page.mouse.up();
    await expect(box).toBeVisible();
    await outside();
    await expect(box).toHaveCount(0);
  }
  await login(page);
  for (const name of ['Inscriptions', /^Paiements/]) {
    await page.getByRole('button', { name }).click();
    await expect(box).toBeVisible();
    await outside();
    await expect(box).toHaveCount(0);
  }
});
