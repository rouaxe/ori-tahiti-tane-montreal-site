import { type Answer, QUESTIONS } from '@shared/registration';
import { DEFAULT_CONTENT } from '../content/default-content';
import type { RegistrationRow } from './backend';

/** Personnes inventées, pour montrer la liste des inscriptions dans la version d'essai seulement. */
export function demoRegistrations(): RegistrationRow[] {
  const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString();
  const make = (n: number, name: string, planAt: number, answers: Record<string, Answer>, more: Partial<RegistrationRow> = {}): RegistrationRow => ({
    id: `exemple-${n}`, createdAt: day(n), lang: 'fr', planName: DEFAULT_CONTENT.plans[planAt].name.fr, planPrice: DEFAULT_CONTENT.plans[planAt].price, name, birthDate: `19${80 + n * 2}-0${n}-1${n}`, phone: `514 555-010${n}`, email: `exemple${n}@exemple.ca`,
    answers: QUESTIONS.map(q => ({ id: q.id, question: q.fr, answer: answers[q.id] ?? (['q8', 'q9', 'q10'].includes(q.id) ? 'oui' : 'non') })),
    injuryDetails: '', otherDetails: '', signature: name, signedOn: day(n).slice(0, 10), termsText: 'Les abonnements ne sont pas remboursables.', status: 'nouvelle', paid: false, mailStatus: 'envoye', ...more,
  });
  return [
    make(1, 'Manutea (exemple)', 1, { q6: 'oui', q10: 'limites' }, { injuryDetails: 'Entorse de la cheville droite en 2025. Éviter les sauts.' }),
    make(2, 'Tamatoa (exemple)', 2, {}, { paid: true, status: 'confirmee' }),
    make(3, 'Olivier (exemple)', 0, { q8: 'non', q9: 'non' }, { paid: true }),
    make(4, 'James (exemple)', 1, { q12: 'oui' }, { lang: 'en', otherDetails: 'Allergic to peanuts.', mailStatus: 'echec' }),
    make(5, 'Keanu (exemple)', 2, { q9: 'non' }, { paid: true, status: 'archivee' }),
  ];
}
