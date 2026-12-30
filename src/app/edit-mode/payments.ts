import { type Period, left, periodState } from '@shared/periods';
import type { RegistrationRow } from '../core/backend/backend';

export const STATES = { 'a-payer': 'Non payé', 'en-cours': 'Payé', epuise: 'Plus de séance', termine: 'Forfait terminé' } as const;
export const running = (p: Period) => periodState(p) === 'en-cours';
export const leftText = (p: Period) => `${left(p)} sur ${p.sessions}`;

/** Les personnes à relancer, sans les fiches archivées. */
export const due = (rows: RegistrationRow[]) => rows.filter(r => r.status !== 'archivee' && !running(r.periods[0]));

export interface Payment { id: string; name: string; plan: string; price: number; on: string; by: string; fresh: boolean }
/** Tous les paiements reçus, le plus récent en premier. « since » : dernière visite de l'équipe. */
export const payments = (rows: RegistrationRow[], since: string): Payment[] => rows
  .flatMap(r => r.periods.flatMap(p => (p.paidAt ? [{ id: p.id, name: r.name, plan: p.planName, price: p.price, on: p.paidAt, by: p.paidBy === 'stripe' ? 'En ligne' : 'Noté par l’équipe', fresh: Date.parse(p.paidAt) > Date.parse(since) }] : [])))
  .sort((a, b) => Date.parse(b.on) - Date.parse(a.on));

const SEEN = 'ori-tane-paiements-vus';
export const lastSeen = (): string => { try { return localStorage.getItem(SEEN) ?? '1970-01-01'; } catch { return '1970-01-01'; } };
export const markSeen = (): void => { try { localStorage.setItem(SEEN, new Date().toISOString()); } catch { /* stockage bloqué */ } };
