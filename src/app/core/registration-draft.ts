import { Injectable, signal } from '@angular/core';

/** Forfait choisi dans la page, repris par le formulaire même s'il n'est pas encore chargé. */
@Injectable({ providedIn: 'root' })
export class RegistrationDraft {
  readonly planId = signal('');
}
