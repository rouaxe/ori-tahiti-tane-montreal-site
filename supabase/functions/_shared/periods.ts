/** Une période : un forfait, ses séances et sa durée. Les mêmes règles sont écrites en SQL dans la migration « members ». */
export interface Period {
  id: string; planId: string; planName: string; price: number; sessions: number;
  startsOn: string; endsOn: string | null; paidAt: string | null; paidBy: 'stripe' | 'equipe' | null;
  /** Dates des présences, la plus récente en premier. */
  attended: string[];
}
export type PeriodState = 'a-payer' | 'en-cours' | 'epuise' | 'termine';

export const left = (p: Period): number => Math.max(0, p.sessions - p.attended.length);
/** « 2026-01-31 », à l'heure de Montréal. */
export const today = (now = new Date()): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
export function periodState(p: Period, day = today()): PeriodState {
  if (!p.paidAt) return 'a-payer';
  if (p.endsOn && p.endsOn < day) return 'termine';
  return left(p) === 0 ? 'epuise' : 'en-cours';
}
