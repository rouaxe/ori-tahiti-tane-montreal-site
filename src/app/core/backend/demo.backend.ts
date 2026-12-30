import { Injectable } from '@angular/core';
import { TEAM_EMAIL } from '@shared/defaults';
import { QUESTIONS, type Registration } from '@shared/registration';
import { periodState, today } from '@shared/periods';
import { type ContentPatch, mergeContent, readPatch } from '../content/content.model';
import { DEFAULT_CONTENT } from '../content/default-content';
import { type Account, AdminBackend, AdminError, Backend, type Checkout, type MailSettings, MemberBackend, MemberError, type MemberRow, type RegisterResult, type RegistrationRow, type SignInStep, type Status } from './backend';
import { makePeriod, openPeriod, pay } from './demo-periods';

type Key = 'content' | 'rows2' | 'photos' | 'mail' | 'password' | 'members';

/** Petit rangement dans le navigateur (IndexedDB), pour que la version d'essai se souvienne. */
async function box<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await new Promise<IDBDatabase>((ok, ko) => {
    const o = indexedDB.open('ori-tane-essai', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('v');
    o.onsuccess = () => ok(o.result);
    o.onerror = () => ko(o.error);
  });
  return new Promise<T>((ok, ko) => {
    const r = run(db.transaction('v', mode).objectStore('v'));
    r.onsuccess = () => ok(r.result as T);
    r.onerror = () => ko(r.error);
  }).finally(() => db.close());
}
const read = <T>(k: Key) => box<T | undefined>('readonly', s => s.get(k));
/** Les exemples sont gardés dès la première lecture : leurs périodes ne doivent pas changer d'une fois à l'autre. */
async function readRows(): Promise<RegistrationRow[]> {
  const kept = await read<RegistrationRow[]>('rows2');
  if (kept) return kept;
  const rows = (await import('./demo-registrations')).demoRegistrations();
  await write('rows2', rows);
  return rows;
}
const editRow = async (id: string, fn: (r: RegistrationRow) => RegistrationRow) => write('rows2', (await readRows()).map(r => (r.id === id ? fn(r) : r)));
const plans = async () => mergeContent(DEFAULT_CONTENT, readPatch(await read('content'))).plans;
/** Un compte garde ses anciens courriels, pour retrouver ses inscriptions après un changement. */
interface DemoMember extends MemberRow { password: string; emails: string[]; ready: boolean }
const member = (n: number, google = false): DemoMember => ({ email: `exemple${n}@exemple.ca`, emails: [`exemple${n}@exemple.ca`], password: 'fenua', createdAt: new Date().toISOString(), lastSignIn: null, google, name: null, ready: true });
const readMembers = async () => (await read<DemoMember[]>('members')) ?? [member(2), member(3, true), member(4)];
const SESSION = 'ori-tane-essai-membre';
const session = { get: () => { try { return localStorage.getItem(SESSION); } catch { return null; } }, set: (v: string | null) => { try { if (v) localStorage.setItem(SESSION, v); else localStorage.removeItem(SESSION); } catch { /* stockage bloqué */ } } };
const write = (k: Key, v: unknown) => box<void>('readwrite', s => s.put(v, k));

@Injectable()
export class DemoBackend extends Backend {
  readonly demo = true;
  readonly ready = true;
  async loadContent(): Promise<unknown> { return (await read<unknown>('content')) ?? null; }

  async register(r: Registration): Promise<RegisterResult> {
    const all = await plans(), plan = all.find(p => p.id === r.planId) ?? all[0];
    const row: RegistrationRow = {
      id: r.id, createdAt: new Date().toISOString(), lang: r.lang, planName: plan.name.fr, planPrice: plan.price, name: r.name, birthDate: r.birthDate, phone: r.phone, email: r.email,
      answers: QUESTIONS.map(q => ({ id: q.id, question: q.fr, answer: r.answers[q.id] })), injuryDetails: r.injuryDetails, otherDetails: r.otherDetails, signature: r.signature, signedOn: r.signedOn,
      termsText: '', status: 'nouvelle', mailStatus: 'attente', periods: [makePeriod(plan)],
    };
    await write('rows2', [row, ...(await readRows())]);
    return 'demo';
  }
  async admin(): Promise<AdminBackend> { return new DemoAdmin(); }
  hasMember(): boolean { return !!session.get(); }
  async member(): Promise<MemberBackend> { return new DemoMemberBackend(); }
}

class DemoAdmin extends AdminBackend {
  readonly needsEmail = false;
  async signIn(_email: string, password: string): Promise<SignInStep> {
    if (password !== (await this.password())) throw new AdminError('Mot de passe incorrect.');
    return { step: 'done' };
  }
  private async password() { return (await read<string>('password')) ?? 'fenua'; }
  async requestReset(): Promise<void> { /* aucun courriel dans la version d'essai */ }
  async verifyReset(_email: string, code: string): Promise<SignInStep> {
    if (code !== '123456') throw new AdminError('Code incorrect.');
    return { step: 'done' };
  }
  async changePassword(password: string, current?: string): Promise<void> {
    if (current !== undefined && current !== (await this.password())) throw new AdminError('Le mot de passe actuel est incorrect.');
    await write('password', password);
  }
  async verifyCode(): Promise<void> { /* pas de deuxième étape dans la version d'essai */ }
  async signOut(): Promise<void> { /* rien à fermer */ }
  async loadContent(): Promise<unknown> { return (await read<unknown>('content')) ?? null; }
  saveContent(patch: ContentPatch) { return write('content', patch); }
  async uploadPhoto(photo: Blob): Promise<string> {
    const src = await new Promise<string>((ok, ko) => { const f = new FileReader(); f.onload = () => ok(f.result as string); f.onerror = () => ko(f.error); f.readAsDataURL(photo); });
    await write('photos', [src, ...(await this.listPhotos())]);
    return src;
  }
  async listPhotos() { return (await read<string[]>('photos')) ?? []; }
  registrations() { return readRows(); }
  setStatus(id: string, status: Status) { return editRow(id, r => ({ ...r, status })); }
  async setPaid(id: string, paid: boolean) {
    const all = await plans();
    await editRow(id, r => {
      const [last, ...rest] = paid ? openPeriod(r, all) : r.periods;
      if (!paid && last.paidBy === 'stripe') throw new AdminError('Ce paiement vient de Stripe : il s’annule dans Stripe, pas ici.');
      return { ...r, periods: [paid ? (last.paidAt ? last : pay(last, 'equipe', all)) : { ...last, paidAt: null, paidBy: null, endsOn: null }, ...rest] };
    });
  }
  async setPresent(id: string, present: boolean) {
    const all = await plans(), now = today();
    await editRow(id, r => {
      if (present && r.periods.some(p => p.attended.includes(now))) return r;
      if (present) { const [last, ...rest] = openPeriod(r, all); return { ...r, periods: [{ ...last, attended: [now, ...last.attended] }, ...rest] }; }
      const periods = r.periods.map(p => ({ ...p, attended: p.attended.filter(d => d !== now) })), [last, before] = periods;
      // La période ouverte par ce clic disparaît avec lui
      return { ...r, periods: before && !last.paidAt && !last.attended.length && last.planId === before.planId && r.periods[0].attended.length ? periods.slice(1) : periods };
    });
  }
  async members() {
    const rows = await readRows();
    return (await readMembers()).filter(m => m.ready).map(m => ({ ...m, name: rows.filter(r => m.emails.includes(r.email.toLowerCase())).map(r => r.name).join(', ') || null }));
  }
  async deleteRegistration(id: string) { await write('rows2', (await readRows()).filter(r => r.id !== id)); }
  async mailSettings() { return (await read<MailSettings>('mail')) ?? { notifyEmail: TEAM_EMAIL, practiceInfo: { fr: '', en: '' } }; }
  saveMailSettings(s: MailSettings) { return write('mail', s); }
}

const norm = (email: string) => email.trim().toLowerCase();
class DemoMemberBackend extends MemberBackend {
  private pending = '';
  private async edit(email: string, change: Partial<DemoMember>) { await write('members', (await readMembers()).map(m => (m.email === norm(email) ? { ...m, ...change } : m))); }
  private async me(): Promise<DemoMember> {
    const m = (await readMembers()).find(x => x.email === session.get());
    if (!m) throw new MemberError('accSession');
    return m;
  }
  private async enter(email: string) { session.set(norm(email)); await this.edit(email, { lastSignIn: new Date().toISOString() }); }

  async googleReady() { return true; }
  async signInWithGoogle() { await this.enter('exemple3@exemple.ca'); return true; }
  async signIn(email: string, password: string) {
    const m = (await readMembers()).find(x => x.email === norm(email) && x.ready);
    if (!m || m.password !== password) throw new MemberError('accWrong');
    await this.enter(email);
  }
  async signUp(email: string, password: string) {
    const all = await readMembers(), e = norm(email);
    // Un compte qui existe déjà n'est pas touché, et rien ne le dit
    if (all.some(m => m.email === e && m.ready)) return;
    await write('members', [...all.filter(m => m.email !== e), { ...member(0), email: e, emails: [e], password, ready: false }]);
  }
  async requestReset() { /* aucun courriel dans la version d'essai */ }
  async requestEmail(email: string) { await this.me(); this.pending = norm(email); }
  async verify(kind: 'signup' | 'recovery' | 'email_change', email: string, code: string) {
    const all = await readMembers(), found = all.find(m => m.email === norm(email));
    if (code !== '123456' || (kind === 'email_change' ? !!found || this.pending !== norm(email) : !found || found.ready === (kind === 'signup'))) throw new MemberError('accCode');
    if (kind === 'email_change') { const m = await this.me(); await this.edit(m.email, { email: this.pending, emails: [...m.emails, this.pending] }); }
    else if (kind === 'signup') await this.edit(email, { ready: true });
    await this.enter(email);
  }
  async changePassword(password: string, current?: string) {
    const m = await this.me();
    if (current !== undefined && current !== m.password) throw new MemberError('accWrong');
    await this.edit(m.email, { password });
  }
  async signOut() { session.set(null); }
  async account(): Promise<Account> {
    const m = await this.me();
    return { email: m.email, people: (await readRows()).filter(r => m.emails.includes(norm(r.email))).map(r => ({ id: r.id, name: r.name, periods: r.periods })) };
  }
  async choose(personId: string, planId: string): Promise<Checkout> {
    await this.me();
    const plan = (await plans()).find(p => p.id === planId);
    if (!plan) throw new MemberError('accNetwork');
    await editRow(personId, r => {
      const s = periodState(r.periods[0]);
      if (s === 'en-cours') throw new MemberError('accRunning');
      return { ...r, periods: s === 'a-payer' ? [{ ...makePeriod(plan), attended: r.periods[0].attended }, ...r.periods.slice(1)] : [makePeriod(plan), ...r.periods] };
    });
    return { kind: 'trial' };
  }
  async payTrial(personId: string) { await this.me(); const all = await plans(); await editRow(personId, r => ({ ...r, periods: [pay(r.periods[0], 'stripe', all), ...r.periods.slice(1)] })); }
}
