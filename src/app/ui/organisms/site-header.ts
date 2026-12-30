import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, PLATFORM_ID, afterNextRender, inject, signal } from '@angular/core';
import type { SectionId } from '../../core/content/content.model';
import { LangService } from '../../core/i18n/lang.service';
import { AccountStore } from '../../core/account.store';
import { EditableText } from '../atoms/editable-text';
import { Icon } from '../atoms/icon';
import { Jump } from '../atoms/jump';
import { LangSwitch } from '../atoms/lang-switch';

@Component({
   
  selector: 'header[appHeader]',
  imports: [EditableText, Icon, Jump, LangSwitch],
  template: `
    <a class="brand" appJump="accueil"><img src="icons/medaillon.webp" alt="" width="62" height="62"><span>‘Ori Tahiti Tāne<small>Montréal</small></span></a>
    <nav class="bar" [attr.aria-label]="lang.ui('navMain')">
      @for (l of links; track l) { <a [appJump]="l" [attr.aria-current]="current() === l ? 'true' : null"><span [appText]="'nav.' + l"></span></a> }
    </nav>
    <app-lang-switch />
    <button type="button" class="who" (click)="account.open.set(true)"><app-icon name="user" /><span>{{ lang.ui(account.signedIn() ? 'myAccount' : 'signIn') }}</span></button>
    <a class="btn small" appJump="inscription"><span appText="nav.inscription"></span></a>
    <details class="burger"><summary>Menu</summary>
      <nav [attr.aria-label]="lang.ui('navMobile')">
        @for (l of links; track l) { <a [appJump]="l"><span [appText]="'nav.' + l"></span></a> }
        <a appJump="inscription"><span appText="nav.inscription"></span></a>
      </nav>
    </details>
  `,
  styles: `
    :host { position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: clamp(12px, 2vw, 28px); padding: 14px var(--gutter); background: var(--paper); }
    .brand { display: flex; align-items: center; gap: 12px; margin-right: auto; text-decoration: none; font: 400 18px/1.24 var(--display); }
    .brand small { display: block; font: 500 14px/1.3 var(--body); }
    .brand img { width: 62px; height: 62px; }
    .bar { display: flex; gap: 4px; }
    nav a { position: relative; display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; text-decoration: none; font-size: 16px; }
    .bar a::after { content: ''; position: absolute; left: 12px; right: 12px; bottom: 5px; height: 3px; background: var(--red); transform: scaleX(0); transform-origin: 0 50%; transition: transform 280ms var(--out); }
    .bar a[aria-current] { font-weight: 700; }
    .bar a[aria-current]::after { transform: none; }
    @media (hover: hover) { .bar a:hover::after { transform: none; } }
    .who { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; min-width: 44px; justify-content: center; padding: 0 8px; border: 0; background: none; color: inherit; font: 700 16px/1.2 var(--body); white-space: nowrap; cursor: pointer; }
    @media (hover: hover) { .who:hover { color: var(--leaf); text-decoration: underline; text-underline-offset: 5px; } }
    .burger { display: none; }
    summary { min-height: 44px; display: flex; align-items: center; font-weight: 700; cursor: pointer; }
    .burger nav { position: absolute; right: 16px; top: 100%; display: grid; min-width: 220px; padding: 8px 12px; background: var(--paper); border: 3px solid var(--ink); }
    @media (max-width: 1130px) { .bar { display: none; } .burger { display: block; } }
    /* Le panneau d'édition prend 400 px : le menu se resserre pour ne pas passer sur le nom */
    @media (max-width: 1530px) and (min-width: 900px) { :host-context(.panel-open) .brand span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
    @media (max-width: 1330px) and (min-width: 900px) { :host-context(.panel-open) .bar { display: none; } :host-context(.panel-open) .burger { display: block; } }
    @media (max-width: 620px) { :host { gap: 8px; padding-inline: 16px; } .btn { display: none; } .who span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } .brand { font-size: 15px; gap: 8px; } .brand small { font-size: 13px; } .brand img { width: 52px; height: 52px; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteHeader {
  protected readonly lang = inject(LangService);
  protected readonly account = inject(AccountStore);
  protected readonly links: SectionId[] = ['esprit', 'galerie', 'forfaits', 'conditions'];
  protected readonly current = signal('');

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const seen = new Map<string, boolean>();
      // La section en cours est celle qui passe au quart de l'écran, juste sous le menu
      const spy = new IntersectionObserver(es => {
        es.forEach(e => seen.set(e.target.id, e.isIntersecting));
        this.current.set(this.links.find(l => seen.get(l)) ?? '');
      }, { root: document, rootMargin: '-25% 0px -74% 0px' });
      this.links.forEach(l => { const s = document.getElementById(l); if (s) spy.observe(s); });
      destroy.onDestroy(() => spy.disconnect());
    });
  }
}
