import { DEFAULT_PLANS, type Plan, planTerms } from '@shared/defaults';
import { type Period, periodState, today } from '@shared/periods';
import type { RegistrationRow } from './backend';

/** Les règles de la base, refaites dans le navigateur pour la version d'essai. */
export const makePeriod = (plan: Pick<Plan, 'id' | 'name' | 'price' | 'sessions' | 'months'>): Period => {
  return { id: crypto.randomUUID(), planId: plan.id, planName: plan.name.fr, price: plan.price, sessions: planTerms(plan).sessions, startsOn: today(), endsOn: null, paidAt: null, paidBy: null, attended: [] };
};
const planOf = (p: Period, plans: Plan[]): Plan => plans.find(x => x.id === p.planId) ?? { ...DEFAULT_PLANS[0], id: p.planId, name: { fr: p.planName, en: p.planName }, price: p.price, sessions: p.sessions, months: 0 };

export function pay(p: Period, by: 'stripe' | 'equipe', plans: Plan[], on = new Date()): Period {
  const first = [today(on), ...p.attended].sort()[0], n = planTerms(planOf(p, plans)).months;
  const end = new Date(first + 'T12:00:00');
  end.setMonth(end.getMonth() + n); end.setDate(end.getDate() - 1);
  return { ...p, paidAt: on.toISOString(), paidBy: by, startsOn: first, endsOn: n ? today(end) : null };
}
/** Celle où compter une présence ou un paiement : la période en cours ou à payer, sinon une nouvelle avec le même forfait. */
export function openPeriod(r: RegistrationRow, plans: Plan[]): Period[] {
  const last = r.periods[0], s = periodState(last);
  return s === 'a-payer' || s === 'en-cours' ? r.periods : [{ ...makePeriod(planOf(last, plans)), planName: last.planName, price: last.price, sessions: last.sessions }, ...r.periods];
}
