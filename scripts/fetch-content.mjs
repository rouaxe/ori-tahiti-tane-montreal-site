// Avant la mise en ligne : reprend le dernier contenu publié, pour que Google et les IA lisent les textes et les prix à jour.
import { readFile, writeFile } from 'node:fs/promises';

const config = await readFile('src/config/site.config.ts', 'utf8');
const get = k => new RegExp(`${k}: '([^']*)'`).exec(config)?.[1] ?? '';
const url = get('supabaseUrl'), key = get('supabaseKey'), out = 'src/config/published-content.json';
if (!url || !key) {
  console.log('Serveur non configuré : contenu d’origine.');
} else {
  try {
    const r = await fetch(`${url}/rest/v1/site_content?select=data&id=eq.1`, { headers: { apikey: key }, signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`réponse ${r.status}`);
    const data = (await r.json())[0]?.data;
    if (typeof data !== 'object' || data === null) throw new Error('contenu vide');
    await writeFile(out, JSON.stringify(data) + '\n');
    console.log('Contenu publié repris.');
  } catch (e) {
    // En ligne, on préfère arrêter : sinon les moteurs de recherche liraient d'anciens prix
    console.error(`Contenu inaccessible : ${e.message}`);
    process.exit(process.env.CI ? 1 : 0);
  }
}
