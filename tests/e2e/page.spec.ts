import { expect, test } from '@playwright/test';

const LIVE = 'http://127.0.0.1:4301/ori-tahiti-tane-montreal-site/';

test('le site construit s’affiche sans erreur, en français et en anglais, sous sa politique de sécurité', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
  page.on('pageerror', e => problems.push(e.message));
  await page.route('https://*.supabase.co/**', r => r.fulfill({ json: [{ data: {} }] }));
  await page.route('https://www.google.com/**', r => r.fulfill({ contentType: 'text/html', body: 'carte' }));
  for (const [url, lang, h2] of [[LIVE, 'fr', 'L’esprit du guerrier'], [LIVE + 'en/', 'en', 'The spirit of the warrior']]) {
    await page.goto(url);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.getByRole('heading', { name: h2 })).toBeVisible();
    await page.locator('footer').scrollIntoViewIfNeeded();
    await expect(page).toHaveTitle('Ori Tahiti Tane Montréal');
    await expect(page.frameLocator('footer iframe').getByText('carte')).toBeVisible();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', `https://rouaxe.github.io/ori-tahiti-tane-montreal-site/${lang === 'en' ? 'en/' : ''}`);
  }
  expect(problems).toEqual([]);
});

test('le HTML reçu contient déjà les textes, les prix et les données structurées', async ({ request }) => {
  const html = await (await request.get(LIVE)).text();
  for (const s of ['L’esprit du guerrier', '130&nbsp;$', 'hreflang="en-CA"', '"priceCurrency":"CAD"']) expect(html).toContain(s);
  expect((await request.get(LIVE + 'sitemap.xml')).ok()).toBe(true);
  expect((await request.get(LIVE + 'nexiste-pas')).status()).toBe(404);
});

test('le pied de page donne l’adresse, et les conditions s’ouvrent avec les crédits photo', async ({ page }) => {
  await page.goto('/');
  const foot = page.locator('footer');
  await expect(foot).toContainText('3680, rue Jeanne-Mance');
  await expect(foot).not.toContainText('Beugnot');
  await foot.getByRole('button', { name: 'Conditions du site' }).click();
  const box = page.getByRole('dialog', { name: 'Conditions du site' });
  await expect(box.getByRole('link', { name: 'Eric Beugnot' })).toBeVisible();
  await expect(box).toContainText('ne sont pas remboursables');
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await page.getByRole('button', { name: 'Lire les conditions' }).click();
  await expect(box).toBeVisible();
});

test('changer de langue garde la page en place', async ({ page }) => {
  await page.goto(LIVE);
  await page.evaluate(() => scrollTo(0, 900));
  await page.locator('app-lang-switch a').click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole('heading', { name: 'The spirit of the warrior' })).toBeAttached();
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(500);
});

test('aucun défilement horizontal, du petit téléphone au grand écran', async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
  }
});

test('« Voir les forfaits » descend en douceur, « Choisir » coche le forfait', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.getByRole('link', { name: 'Voir les forfaits' }).click();
  await page.waitForTimeout(250);
  const mid = await page.evaluate(() => scrollY);
  await expect.poll(() => page.evaluate(() => Math.round(document.getElementById('forfaits')!.getBoundingClientRect().top))).toBeLessThan(100);
  expect(mid).toBeLessThan(await page.evaluate(() => scrollY));
  await page.locator('#forfaits li').nth(2).getByRole('link').click();
  await expect(page.locator('app-registration-form input[value=trimestriel]')).toBeChecked();
});

test('la galerie s’ouvre, avance au clavier et se ferme', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Voir les 7 photos' }).click();
  const box = page.getByRole('dialog', { name: 'Galerie de photos' });
  await expect(box.getByText('1 / 7')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(box.getByText('7 / 7')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
});

test('un nom écrit avant la fin du chargement n’est pas perdu', async ({ page }) => {
  let release = () => {};
  const gate = new Promise<void>(ok => (release = ok));
  await page.route('**/*.js', async r => { await gate; await r.continue(); });
  await page.goto('/', { waitUntil: 'commit' });
  await page.locator('#name').fill('Teva Exemple');
  await expect(page.locator('app-registration-form button[type=submit]')).toBeDisabled();
  release();
  await page.locator('p-datepicker').first().waitFor();
  await expect(page.locator('#name')).toHaveValue('Teva Exemple');
  await page.locator('app-registration-form button[type=submit]').click();
  await expect(page.getByText('Il manque 4 réponses')).toBeVisible();
});

test('des clics rapides sur les flèches ne sélectionnent pas la photo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Voir les 7 photos' }).click();
  await page.getByRole('button', { name: 'Photo suivante' }).click({ clickCount: 3 });
  await expect(page.getByRole('dialog').getByText('4 / 7')).toBeVisible();
  expect(await page.evaluate(() => getSelection()?.type)).not.toBe('Range');
});

test('un lien du menu s’arrête juste au-dessus du titre', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const id of ['esprit', 'galerie', 'forfaits', 'conditions', 'inscription']) {
    const menu = page.locator('header summary');
    if (await menu.isVisible()) await menu.click();
    await page.locator(`header a[href$="#${id}"]:visible`).first().click();
    const gap = await page.evaluate(id => document.querySelector(`#${id} h2`)!.getBoundingClientRect().top - document.querySelector('header')!.getBoundingClientRect().bottom, id);
    expect(gap, id).toBeGreaterThanOrEqual(0);
    expect(gap, id).toBeLessThan(48);
    if (id !== 'inscription' && !(await menu.isVisible())) await expect(page.locator('header .bar [aria-current]')).toHaveAttribute('href', `#${id}`);
  }
});
