import { Injectable, inject, signal } from '@angular/core';
import { Backend } from './backend/backend';

/** Ouvre la fenêtre « Mon compte », et sait si un membre est connecté. */
@Injectable({ providedIn: 'root' })
export class AccountStore {
  private readonly backend = inject(Backend);
  readonly open = signal(false);
  readonly signedIn = signal(false);

  /** Dans le navigateur seulement : le lien des courriels et le retour de Google ouvrent le compte. */
  start(): void {
    this.refresh();
    if (new URLSearchParams(location.search).has('compte')) this.open.set(true);
  }
  refresh(): void { this.signedIn.set(this.backend.hasMember()); }
  close(): void {
    this.open.set(false);
    this.refresh();
    try { if (location.search) history.replaceState(history.state, '', location.pathname + location.hash); } catch { /* adresse protégée */ }
  }
}
