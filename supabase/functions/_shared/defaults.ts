import type { Localized } from './registration.ts';

/** Forfaits et engagements d'origine : le site les affiche, le serveur s'en sert pour remplir la fiche. */
export interface Plan { id: string; name: Localized; price: number; unit: Localized; description: Localized; featured?: boolean;
  /** Séances comprises, et durée en mois (0 : valable jusqu'à la dernière séance). */
  sessions?: number; months?: number }

const t = (fr: string, en: string): Localized => ({ fr, en });

export const DEFAULT_PLANS: Plan[] = [
  { id: 'decouverte', sessions: 1, months: 0, name: t('Séance découverte', 'Trial class'), price: 15, unit: t('la séance', 'per class'), description: t('Un cours unique pour découvrir le rythme et les pas de base. Lance prêtée sur place.', 'A single class to discover the rhythm and basic steps. Spear lent on site.') },
  { id: 'mensuel', sessions: 4, months: 1, featured: true, name: t('Forfait mensuel', 'Monthly plan'), price: 50, unit: t('par mois', 'per month'), description: t('4 séances par mois : pas fondamentaux, chorégraphies collectives et suivi régulier.', '4 classes a month: core steps, group choreography and steady coaching.') },
  { id: 'trimestriel', sessions: 12, months: 3, name: t('Forfait trimestriel', 'Three-month plan'), price: 130, unit: t('pour 3 mois', 'for 3 months'), description: t('12 séances, environ 10,80 $ chacune : lance, chants et préparation à la scène.', '12 classes, about $10.80 each: spear, chants and stage preparation.') },
];
/** Reçoit les avis d'inscription, et figure dans le pied de page et les conditions. */
export const TEAM_EMAIL = 'oritahititane.mtl@gmail.com';
export const ADDRESS = t('3680, rue Jeanne-Mance, #103, Montréal (Québec) H2X 2K5', '3680 Rue Jeanne-Mance #103, Montréal, Quebec H2X 2K5');
export const TERMS = t('J’accepte les conditions : les abonnements ne sont pas remboursables.', 'I accept the terms: subscriptions are non-refundable.');
export const HEALTH_CONSENT = t('J’accepte que le collectif conserve mes réponses de santé, seulement pour ma sécurité pendant les cours. Je peux demander à les consulter, à les corriger ou à les faire supprimer.', 'I agree that the collective keeps my health answers, only for my safety during classes. I can ask to see, correct or delete them.');
/** Un forfait enregistré avant l'ajout des séances garde celles d'origine. */
export function planTerms(p: Pick<Plan, 'id' | 'sessions' | 'months'>): { sessions: number; months: number } {
  const own = DEFAULT_PLANS.find(d => d.id === p.id), whole = (v: unknown, min: number, max: number, or: number) => (Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : or);
  return { sessions: whole(p.sessions, 1, 200, own?.sessions ?? 1), months: whole(p.months, 0, 24, own?.months ?? 0) };
}
