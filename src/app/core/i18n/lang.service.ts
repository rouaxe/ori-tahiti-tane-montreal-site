import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { type Lang, type Localized, pick } from '@shared/registration';
import { filter, map } from 'rxjs';
import { UI, type UiKey } from './ui-strings';

/** La langue vient de l'adresse : le français par défaut, l'anglais sous « /en ». */
@Injectable({ providedIn: 'root' })
export class LangService {
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly url = toSignal(this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(e => e.urlAfterRedirects)), { initialValue: this.router.url });

  readonly lang = computed<Lang>(() => (/^\/en(?![\w-])/.test(this.url()) ? 'en' : 'fr'));
  readonly other = computed<Lang>(() => (this.lang() === 'fr' ? 'en' : 'fr'));

  constructor() {
    effect(() => (this.doc.documentElement.lang = this.lang()));
  }

  pick(value: Localized): string {
    if (this.lang() === 'en') return pick(value, 'en');
    // Espace insécable avant la ponctuation double : jamais de « : » seul en début de ligne
    return value.fr.replace(/ (?=[:;?!»$])/g, '\u00a0');
  }
  ui(key: UiKey, vars: Record<string, string | number> = {}): string {
    return Object.entries(vars).reduce((s, [k, v]) => s.replace(`{${k}}`, String(v)), UI[key][this.lang()] as string);
  }
}
