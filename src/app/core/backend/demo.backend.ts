import { Injectable } from '@angular/core';
import { TEAM_EMAIL } from '@shared/defaults';
import { QUESTIONS, type Registration } from '@shared/registration';
import type { ContentPatch } from '../content/content.model';
import { DEFAULT_CONTENT } from '../content/default-content';
import { AdminBackend, AdminError, Backend, type MailSettings, type RegisterResult, type RegistrationChange, type RegistrationRow, type SignInStep } from './backend';

type Key = 'content' | 'rows' | 'photos' | 'mail' | 'password';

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
const readRows = async () => (await read<RegistrationRow[]>('rows')) ?? (await import('./demo-registrations')).demoRegistrations();
const write = (k: Key, v: unknown) => box<void>('readwrite', s => s.put(v, k));

@Injectable()
export class DemoBackend extends Backend {
  readonly demo = true;
  readonly ready = true;
  async loadContent(): Promise<unknown> { return (await read<unknown>('content')) ?? null; }

  async register(r: Registration): Promise<RegisterResult> {
    const plan = DEFAULT_CONTENT.plans.find(p => p.id === r.planId);
    const row: RegistrationRow = {
      id: r.id, createdAt: new Date().toISOString(), lang: r.lang, planName: plan?.name.fr ?? r.planId, planPrice: plan?.price ?? 0, name: r.name, birthDate: r.birthDate, phone: r.phone, email: r.email,
      answers: QUESTIONS.map(q => ({ id: q.id, question: q.fr, answer: r.answers[q.id] })), injuryDetails: r.injuryDetails, otherDetails: r.otherDetails, signature: r.signature, signedOn: r.signedOn,
      termsText: '', status: 'nouvelle', paid: false, mailStatus: 'attente',
    };
    await write('rows', [row, ...(await readRows())]);
    return 'demo';
  }
  async admin(): Promise<AdminBackend> { return new DemoAdmin(); }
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
  async registrations() { return (await readRows()).map(r => ({ ...r, paid: !!r.paid })); }
  async updateRegistration(id: string, change: RegistrationChange) { await write('rows', (await this.registrations()).map(r => (r.id === id ? { ...r, ...change } : r))); }
  async deleteRegistration(id: string) { await write('rows', (await this.registrations()).filter(r => r.id !== id)); }
  async mailSettings() { return (await read<MailSettings>('mail')) ?? { notifyEmail: TEAM_EMAIL, practiceInfo: { fr: '', en: '' } }; }
  saveMailSettings(s: MailSettings) { return write('mail', s); }
}
