import { LocationStrategy } from '@angular/common';
import { Injectable } from '@angular/core';

/** Garde l'adresse en mémoire : pour la version d'essai, hébergée à une adresse qu'on ne maîtrise pas. */
@Injectable()
export class MemoryLocationStrategy extends LocationStrategy {
  private url = '/';
  path() { return this.url; }
  prepareExternalUrl(internal: string) { return internal; }
  getState() { return null; }
  pushState(_s: unknown, _t: string, url: string) { this.url = url; }
  replaceState(_s: unknown, _t: string, url: string) { this.url = url; }
  forward() { /* pas d'historique en mémoire */ }
  back() { /* pas d'historique en mémoire */ }
  onPopState() { /* pas d'historique en mémoire */ }
  getBaseHref() { return ''; }
}
