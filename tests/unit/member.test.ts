import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_PLANS, planTerms } from '../../supabase/functions/_shared/defaults.ts';
import type { Mail } from '../../supabase/functions/_shared/mail.ts';
import { type Period, left, periodState, today } from '../../supabase/functions/_shared/periods.ts';
import { type Deps, handle } from '../../supabase/functions/member/handler.ts';
import { handle as remind } from '../../supabase/functions/reminders/handler.ts';

const SITE = 'https://rouaxe.github.io', ID = '3f2b8a52-9c1d-4e7a-8b11-0c5d2e6f7a80';
const period = (o: Partial<Period> = {}): Period => ({ id: 'p', planId: 'mensuel', planName: 'Mensuel', price: 50, sessions: 4, startsOn: '2026-01-31', endsOn: '2026-02-27', paidAt: '2026-01-31T15:00:00Z', paidBy: 'equipe', attended: [], ...o });

test('l’état d’un forfait suit le paiement, la date et les séances', () => {
  assert.equal(periodState(period({ paidAt: null }), '2026-02-01'), 'a-payer');
  assert.equal(periodState(period(), '2026-02-27'), 'en-cours');
  assert.equal(periodState(period(), '2026-02-28'), 'termine');
  assert.equal(periodState(period({ sessions: 1, endsOn: null, attended: ['2026-02-01'] }), '2027-01-01'), 'epuise');
  assert.equal(left(period({ sessions: 1, attended: ['a', 'b'] })), 0);
  assert.equal(today(new Date('2026-01-01T03:00:00Z')), '2025-12-31');
});
test('les séances et la durée d’un forfait, même mal saisies', () => {
  assert.deepEqual(planTerms(DEFAULT_PLANS[1]), { sessions: 4, months: 1 });
  assert.deepEqual(planTerms({ id: 'mensuel' }), { sessions: 4, months: 1 });
  assert.deepEqual(planTerms({ id: 'nouveau', sessions: -3, months: 999 }), { sessions: 1, months: 0 });
});

function world(over: Partial<Deps> = {}) {
  const chosen: unknown[] = [], mails: Mail[] = [];
  const d: Deps = { allowedOrigins: [SITE], siteUrl: SITE, user: async t => (t === 'bon' ? 'u1' : ''), content: async () => ({}), choose: async (...a) => { chosen.push(a); return { period: 'p', name: 'Teva' }; }, mailSettings: async () => ({ notify_email: 'equipe@exemple.ca' }), send: async m => { mails.push(m); }, ...over };
  const post = async (body: unknown, token = 'bon', origin = SITE) => { const r = await handle(new Request('https://x/member', { method: 'POST', headers: { origin, authorization: `Bearer ${token}` }, body: typeof body === 'string' ? body : JSON.stringify(body) }), d); return { status: r.status, body: await r.json() }; };
  return { chosen, mails, post };
}
test('un membre choisit un forfait : prix et séances viennent du serveur', async () => {
  const w = world(), r = await w.post({ registrationId: ID, planId: 'mensuel', price: 1, sessions: 99 });
  assert.deepEqual(r, { status: 200, body: { ok: true, url: null } });
  assert.deepEqual(w.chosen, [['u1', ID, { id: 'mensuel', name: 'Forfait mensuel', price: 50, sessions: 4, months: 1 }]]);
  assert.equal(w.mails[0].to, 'equipe@exemple.ca');
});
test('sans session, depuis un autre site ou avec une demande absurde, rien ne se passe', async () => {
  const w = world(), ok = { registrationId: ID, planId: 'mensuel' };
  assert.equal((await w.post(ok, 'faux')).status, 401);
  assert.equal((await w.post(ok, 'bon', 'https://autre.exemple')).status, 403);
  assert.equal((await w.post({ ...ok, planId: 'gratuit' })).status, 400);
  assert.equal((await w.post({ ...ok, registrationId: 'x' })).status, 400);
  assert.equal((await w.post('null')).status, 400);
  assert.equal(w.chosen.length + w.mails.length, 0);
});
test('forfait en cours : refus. Courriel en panne : le choix reste noté', async () => {
  assert.equal((await world({ choose: async () => null }).post({ registrationId: ID, planId: 'mensuel' })).status, 409);
  assert.equal((await world({ send: async () => { throw new Error('smtp'); } }).post({ registrationId: ID, planId: 'mensuel' })).status, 200);
});
test('les rappels : la clé est exigée, un échec sera retenté, l’équipe reçoit un résumé', async () => {
  const mails: Mail[] = [], done: string[] = [], row = (id: string, email: string, lang: 'fr' | 'en', reason: string) => ({ id, name: id, email, lang, plan_name: 'Mensuel', price: 50, reason });
  const d = { siteUrl: SITE, allowed: async (k: string) => k === 'cle', due: async () => [row('a', 'a@exemple.ca', 'fr', 'a-payer'), row('b', 'panne@exemple.ca', 'fr', 'epuise'), row('c', 'c@exemple.ca', 'en', 'termine')], mailSettings: async () => ({ notify_email: 'equipe@exemple.ca' }), send: async (m: Mail) => { if (m.to.startsWith('panne')) throw new Error('smtp'); mails.push(m); }, reminded: async (id: string) => { done.push(id); } };
  assert.equal((await remind(new Request('https://x/reminders', { method: 'POST' }), d)).status, 403);
  await remind(new Request('https://x/reminders', { method: 'POST', headers: { 'x-cron-key': 'cle' } }), d);
  assert.deepEqual(done, ['a', 'c']);
  assert.deepEqual(mails.map(m => m.to), ['a@exemple.ca', 'c@exemple.ca', 'equipe@exemple.ca']);
  assert.match(mails[0].text, /\?compte/); assert.match(mails[1].subject, /classes/); assert.match(mails[2].subject, /2 forfaits/);
});
