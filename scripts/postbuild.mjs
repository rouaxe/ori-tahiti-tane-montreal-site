// Après la construction : politique de sécurité (CSP), plan du site, robots.txt, llms.txt et page 404.
import { createHash } from 'node:crypto';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.argv[2] ?? 'dist/browser';
const config = await readFile('src/config/site.config.ts', 'utf8');
const get = k => new RegExp(`${k}: '([^']*)'`).exec(config)?.[1] ?? '';
const site = get('siteUrl'), api = get('supabaseUrl');

for (const page of ['index.html', 'en/index.html']) {
  const file = join(root, page);
  let html = await readFile(file, 'utf8');
  // Seuls les scripts écrits par la construction sont permis : chacun est reconnu par son empreinte
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)].filter(([, attrs]) => !/application\/(ld\+)?json/.test(attrs)).map(([, , code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  // Angular charge la feuille de style avec un attribut onload : on revient à un lien simple, compatible avec la politique
  html = html.replace(/<link rel="stylesheet" href="([^"]+)" media="print" onload="[^"]*">(<noscript>.*?<\/noscript>)?/g, '<link rel="stylesheet" href="$1">');
  const policy = [
    "default-src 'none'", `script-src 'self' ${hashes.join(' ')}`, "style-src 'self' 'unsafe-inline'", `img-src 'self' data: blob: ${api}`, "font-src 'self'", `connect-src 'self' ${api}`,
    'frame-src https://www.google.com https://maps.google.com', "manifest-src 'self'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
  ].map(x => x.trim()).join('; ');
  html = html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${policy}">\n<meta name="referrer" content="strict-origin-when-cross-origin">`);
  await writeFile(file, html);
}
await rm(join(root, 'index.csr.html'), { force: true });

const day = new Date().toISOString().slice(0, 10);
const alt = `<xhtml:link rel="alternate" hreflang="fr-CA" href="${site}"/><xhtml:link rel="alternate" hreflang="en-CA" href="${site}en/"/><xhtml:link rel="alternate" hreflang="x-default" href="${site}"/>`;
await writeFile(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${[site, site + 'en/'].map(u => `<url><loc>${u}</loc><lastmod>${day}</lastmod>${alt}</url>`).join('\n')}\n</urlset>\n`);
await writeFile(join(root, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);

// Résumé en texte simple pour les assistants IA, tiré des données structurées de la page
const ld = async p => JSON.parse(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/.exec(await readFile(join(root, p), 'utf8'))[1]);
const fr = await ld('index.html');
await writeFile(join(root, 'llms.txt'), `# ${fr.name}\n\n> ${fr.description}\n\n## Forfaits (dollars canadiens, taxes comprises)\n${fr.makesOffer.map(o => `- ${o.name} : ${o.price} $. ${o.description}`).join('\n')}\n\n## Adresse des cours\n${fr.location.address}\n\n## Pages\n- [Français](${site})\n- [English](${site}en/)\n\n## Inscription\nLe questionnaire de santé est obligatoire pour toute nouvelle personne : ${site}#inscription\n`);

const path = new URL(site).pathname;
await writeFile(join(root, '404.html'), `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page introuvable | Ori Tahiti Tane Montréal</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:16px;padding:24px;background:#F3EAD7;color:#24190F;font:18px/1.6 system-ui,sans-serif}h1{margin:0;font-size:40px;line-height:1.2}a{color:#2F5230;font-weight:700}</style></head><body><main><h1>Cette page n’existe pas</h1><p>Le site tient sur une seule page. <a href="${path}">Retour à l’accueil</a></p><p lang="en">This page does not exist. <a href="${path}en/">Back to the home page</a></p></main></body></html>\n`);
console.log(`Prêt : ${root}`);
