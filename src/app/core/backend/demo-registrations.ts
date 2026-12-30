import { type Answer, QUESTIONS } from '@shared/registration';
import type { Period } from '@shared/periods';
import { today } from '@shared/periods';
import { DEFAULT_CONTENT } from '../content/default-content';
import type { RegistrationRow } from './backend';
import { makePeriod, pay } from './demo-periods';

const day = (ago: number) => new Date(Date.now() - ago * 86_400_000);
/** Un forfait commencé il y a « ago » jours, payé ou non, avec ses présences. */
const past = (planAt: number, ago: number, paid: boolean, attended: number[]): Period => {
  const p = { ...makePeriod(DEFAULT_CONTENT.plans[planAt]), startsOn: today(day(ago)), attended: attended.map(a => today(day(a))) };
  return paid ? { ...pay(p, 'equipe', DEFAULT_CONTENT.plans, day(ago)) } : p;
};

/** Personnes inventées, pour montrer la liste des inscriptions dans la version d'essai seulement. */
export function demoRegistrations(): RegistrationRow[] {
  const make = (n: number, ago: number, name: string, periods: Period[], answers: Record<string, Answer>, more: Partial<RegistrationRow> = {}): RegistrationRow => ({
    id: `exemple-${n}`, createdAt: day(ago).toISOString(), lang: 'fr', planName: periods[0].planName, planPrice: periods[0].price, name, birthDate: `19${80 + n * 2}-0${n}-1${n}`, phone: `514 555-010${n}`, email: `exemple${n}@exemple.ca`,
    answers: QUESTIONS.map(q => ({ id: q.id, question: q.fr, answer: answers[q.id] ?? (['q8', 'q9', 'q10'].includes(q.id) ? 'oui' : 'non') })),
    injuryDetails: '', otherDetails: '', signature: name, signedOn: today(day(ago)), termsText: 'Les abonnements ne sont pas remboursables.', status: 'nouvelle', mailStatus: 'envoye', periods, ...more,
  });
  return [
    make(1, 1, 'Manutea (exemple)', [past(1, 1, false, [])], { q6: 'oui', q10: 'limites' }, { injuryDetails: 'Entorse de la cheville droite en 2025. Éviter les sauts.' }),
    make(2, 24, 'Tamatoa (exemple)', [past(1, 14, true, [7, 14]), past(0, 24, true, [21])], {}, { status: 'confirmee' }),
    make(3, 9, 'Olivier (exemple)', [past(0, 9, true, [7])], { q8: 'non', q9: 'non' }),
    make(4, 40, 'James (exemple)', [past(1, 40, true, [14, 28, 35])], { q12: 'oui' }, { lang: 'en', otherDetails: 'Allergic to peanuts.', mailStatus: 'echec' }),
    make(5, 60, 'Keanu (exemple)', [past(2, 60, true, [7, 14, 21, 28, 35, 42])], { q9: 'non' }, { status: 'confirmee' }),
  ];
}
