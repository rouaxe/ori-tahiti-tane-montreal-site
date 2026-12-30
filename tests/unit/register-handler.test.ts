import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUESTIONS } from '../../supabase/functions/_shared/registration.ts';
import type { Mail } from '../../supabase/functions/_shared/mail.ts';
import { type Deps, handle } from '../../supabase/functions/register/handler.ts';

const SITE = 'https://rouaxe.github.io';
const body = (extra: object = {}) => ({
  id: '3f2b8a52-9c1d-4e7a-8b11-0c5d2e6f7a80', lang: 'fr', planId: 'mensuel', name: 'Teva Exemple', birthDate: '1992-05-14', phone: '514 555-0123', email: 'teva@exemple.ca',
  answers: Object.fromEntries(QUESTIONS.map(q => [q.id, q.id === 'q2' ? 'oui' : 'non'])), injuryDetails: '', otherDetails: 'Asthme léger', accurate: true, terms: true, consent: true, signature: 'Teva Exemple',
  signedOn: new Date().toISOString().slice(0, 10), ...extra,
});
function world(over: Partial<Deps> = {}, content: Record<string, unknown> = {}) {
  const rows: Record<string, unknown>[] = [], mails: Mail[] = [], status: string[] = [];
  const d: Deps = {
    allowedOrigins: [SITE], siteUrl: SITE, allow: async () => true, content: async () => content, mailSettings: async () => ({ notify_email: 'equipe@exemple.ca', practice_fr: 'Mardi 19 h, 1 rue Exemple', practice_en: '' }),
    insert: async r => { if (rows.some(x => x['id'] === r['id'])) return false; rows.push(r); return true; }, recent: async () => ({ total: rows.length, same: rows.length }), mailStatus: async () => status.at(-1) ?? 'attente', setMailStatus: async (_, s) => { status.push(s); }, send: async m => { mails.push(m); }, ...over,
  };
  const post = async (b: unknown, origin = SITE) => { const r = await handle(new Request('https://x/register', { method: 'POST', headers: { origin }, body: typeof b === 'string' ? b : JSON.stringify(b) }), d); return { status: r.status, body: await r.json(), headers: r.headers }; };
  return { rows, mails, status, post, d };
}

test('enregistre et envoie deux courriels sans aucune réponse de santé', async () => {
  const w = world(), r = await w.post(body());
  assert.equal(r.status, 200); assert.equal(r.body.mailed, true); assert.equal(w.rows.length, 1); assert.deepEqual(w.status, ['envoye']);
  assert.deepEqual(w.mails.map(m => m.to), ['teva@exemple.ca', 'equipe@exemple.ca']);
  assert.match(w.mails[0].text, /Mardi 19 h/); assert.match(w.mails[0].text, /50\u00a0\$/); assert.match(w.mails[0].text, /remboursables/);
  for (const m of w.mails) assert.doesNotMatch(m.subject + m.text, /Asthme|cardiaques|1992|514/);
});
test('sans consignes de l’équipe, la confirmation donne l’adresse des cours', async () => {
  const w = world({ mailSettings: async () => ({ notify_email: 'equipe@exemple.ca', practice_fr: '', practice_en: '' }) });
  await w.post(body()); assert.match(w.mails[0].text, /3680, rue Jeanne-Mance/);
});
test('le prix vient du serveur, pas du navigateur', async () => {
  const w = world({}, { plans: [{ id: 'mensuel', name: { fr: 'Mensuel', en: 'Monthly' }, price: 60 }] });
  await w.post(body({ planPrice: 1, price: 1 })); assert.equal(w.rows[0]['plan_price'], 60);
  assert.equal((await w.post(body({ planId: 'gratuit' }))).status, 400);
});
test('la fiche garde le texte des questions tel qu’affiché', async () => {
  const w = world({}, { texts: { 'inscription.q1': { fr: 'Question reformulée ?', en: 'Reworded?' } } });
  await w.post(body()); const a = w.rows[0]['answers'] as { question: string }[]; assert.equal(a.length, 12); assert.equal(a[0].question, 'Question reformulée ?');
});
test('un double envoi ne crée ni deuxième fiche ni deuxième courriel', async () => {
  const w = world(); await w.post(body()); const r = await w.post(body());
  assert.equal(r.status, 200); assert.equal(r.body.mailed, true); assert.equal(w.rows.length, 1); assert.equal(w.mails.length, 2);
});
test('un courriel en panne ne perd pas l’inscription, et le site le sait', async () => {
  const w = world({ send: async () => { throw new Error('smtp'); } }), r = await w.post(body());
  assert.equal(r.status, 200); assert.equal(r.body.mailed, false); assert.equal(w.rows.length, 1); assert.deepEqual(w.status, ['echec']);
});
test('les textes de la fiche sont ceux du site, sans balises : traduction vide, français affiché', async () => {
  const w = world({}, { texts: { 'inscription.terms': { fr: 'Remboursable <b>30 jours</b> &amp; plus', en: '' } } });
  await w.post(body({ lang: 'en' })); assert.equal(w.rows[0]['terms_text'], 'Remboursable 30 jours & plus');
});
test('l’avis à l’équipe est renvoyé après un premier échec', async () => {
  let tries = 0; const w = world(); const send = w.d.send;
  w.d.send = async m => { if (m.to === 'equipe@exemple.ca' && tries++ === 0) throw new Error('smtp'); await send(m); };
  await w.post(body()); assert.equal(tries, 2); assert.equal(w.mails.length, 2);
});
test('un robot ne remplit pas la boîte de courriel', async () => {
  const at = async (total: number, same: number) => { const w = world({ recent: async () => ({ total, same }) }); await w.post(body()); assert.equal(w.rows.length, 1); return w.mails; };
  assert.equal((await at(19, 1)).length, 2); assert.match((await at(20, 1))[1].text, /dernier avis/);
  assert.deepEqual((await at(21, 1)).map(m => m.to), ['teva@exemple.ca']); assert.deepEqual((await at(5, 4)).map(m => m.to), ['equipe@exemple.ca']);
});
test('refuse les autres sites, les robots, les envois trop nombreux et les fiches incomplètes', async () => {
  const w = world();
  const other = await w.post(body(), 'https://ailleurs.example'); assert.equal(other.status, 403); assert.equal(other.headers.get('access-control-allow-origin'), null);
  assert.equal((await w.post(body({ website: 'http://spam' }))).status, 200); assert.equal((await w.post('{')).status, 400); assert.equal((await w.post(body({ answers: {} }))).status, 400);
  assert.equal((await w.post(body({ otherDetails: 'x'.repeat(30_000) }))).status, 413); assert.equal(w.rows.length, 0); assert.equal(w.mails.length, 0);
  assert.equal((await world({ allow: async () => false }).post(body())).status, 429);
});
