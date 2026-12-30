import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QUESTIONS, isBirthDate, isEmail, isPhone, parseRegistration } from '../../supabase/functions/_shared/registration.ts';

const now = new Date('2026-12-30T12:00:00Z');
export const valid = () => ({
  id: '3f2b8a52-9c1d-4e7a-8b11-0c5d2e6f7a80', lang: 'fr', planId: 'mensuel', name: 'Teva Exemple', birthDate: '1992-05-14', phone: '514 555-0123', email: 'teva@exemple.ca',
  answers: Object.fromEntries(QUESTIONS.map(q => [q.id, 'non'])) as Record<string, string>, injuryDetails: '', otherDetails: '', accurate: true, terms: true, consent: true, signature: 'Teva Exemple', signedOn: '2026-12-30',
});
const fields = (x: unknown) => { const r = parseRegistration(x, now); return r.ok ? [] : r.fields; };

test('accepte une inscription complète', () => assert.deepEqual(fields(valid()), []));
test('le questionnaire de santé est obligatoire, question par question', () => {
  for (const q of QUESTIONS) { const v = valid(); delete v.answers[q.id]; assert.deepEqual(fields(v), [q.id]); }
});
test('« limitations » seulement là où le choix existe', () => {
  const v = valid(); v.answers['q10'] = 'limites'; assert.deepEqual(fields(v), []);
  v.answers['q1'] = 'limites'; assert.deepEqual(fields(v), ['q1']);
});
test('une blessure déclarée doit être précisée', () => {
  const v = valid(); v.answers['q7'] = 'oui'; assert.deepEqual(fields(v), ['injuryDetails']);
  v.injuryDetails = 'Genou droit'; assert.deepEqual(fields(v), []);
});
test('les trois engagements sont obligatoires', () => {
  for (const k of ['accurate', 'terms', 'consent']) { assert.deepEqual(fields({ ...valid(), [k]: false }), [k]); assert.deepEqual(fields({ ...valid(), [k]: 'true' }), [k]); }
});
test('refuse un nom qui injecterait un en-tête de courriel', () => assert.deepEqual(fields({ ...valid(), name: 'A\nBcc: x@y.ca' }), ['name']));
test('dates', () => {
  assert.equal(isBirthDate('1992-02-30', now), false); assert.equal(isBirthDate('2027-01-01', now), false); assert.equal(isBirthDate('0092-01-01', now), false); assert.equal(isBirthDate('1992-02-29', now), true);
  assert.deepEqual(fields({ ...valid(), signedOn: '2020-01-01' }), ['signedOn']);
});
test('courriel et téléphone', () => {
  for (const bad of ['a@b', 'a b@c.ca', 'a@b.ca,c@d.ca', '<a@b.ca>']) assert.equal(isEmail(bad), false, bad);
  assert.equal(isEmail('jean-marc.o@exemple.co.uk'), true);
  assert.equal(isPhone('555-0123'), false); assert.equal(isPhone('+1 (514) 555-0123 x12'), true);
});
test('une entrée absurde est refusée sans planter', () => { for (const x of [null, undefined, 3, 'x', [], { answers: 'x' }]) assert.ok(fields(x).length > 5); });
