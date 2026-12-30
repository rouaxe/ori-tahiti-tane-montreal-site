import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { TEAM_EMAIL } from '@shared/defaults';
import { plain } from '@shared/mail';
import { SITE_CONFIG } from '../../../config/site.config';
import type { SectionId } from '../../core/content/content.model';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';
import { EditableText } from '../atoms/editable-text';
import { Jump } from '../atoms/jump';
import { openSiteTerms } from './site-terms';

@Component({
  selector: 'footer[appFooter]',
  imports: [EditableText, Jump],
  template: `
    <div class="wrap">
      <img src="icons/logo-fond-sombre.svg" alt="‘Ori Tahiti Tāne Montréal" width="180" height="180" loading="lazy">
      <div class="where">
        <h2>{{ lang.ui('where') }}</h2>
        <address><span appText="pied.adresse"></span><a [href]="'mailto:' + email">{{ email }}</a></address>
        <a class="btn line small" [href]="mapLink()" target="_blank" rel="noopener">{{ lang.ui('mapOpen') }}</a>
      </div>
      @if (demo) { <p class="map">{{ lang.ui('mapDemo') }}</p> }
      @else { <iframe class="map" [src]="mapFrame()" [title]="lang.ui('map', { address: address() })" loading="lazy" referrerpolicy="no-referrer"></iframe> }
      <nav [attr.aria-label]="lang.ui('navFoot')">
        @for (l of links; track l) { @if (!store.isHidden(l)) { <a [appJump]="l"><span [appText]="'nav.' + l"></span></a> } }
        <button type="button" (click)="openTerms()">{{ lang.ui('siteTerms') }}</button>
        <button type="button" (click)="admin.emit()">{{ lang.ui('admin') }}</button>
      </nav>
    </div>
  `,
  styles: `
    :host { display: block; background: var(--ink); color: #FFF4DF; }
    .wrap { display: grid; grid-template-columns: auto minmax(240px, 1fr) minmax(300px, 1.3fr); align-items: center; gap: 32px clamp(24px, 4vw, 56px); padding-block: 56px 20px; }
    img { width: 180px; height: auto; }
    .where { display: grid; justify-items: start; gap: 14px; }
    h2 { font-size: 28px; }
    address { display: grid; gap: 4px; font-style: normal; max-width: 34ch; overflow-wrap: anywhere; }
    address a { display: inline-flex; align-items: center; min-height: 44px; }
    .map { width: 100%; height: 260px; border: 0; background: var(--brown); }
    p.map { display: grid; place-content: center; padding: 24px; text-align: center; }
    nav { grid-column: 1 / -1; display: flex; flex-wrap: wrap; margin-inline: -12px; padding-top: 12px; border-top: 1px solid var(--line); }
    nav :is(a, button) { display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; background: none; border: 0; color: inherit; font: 400 16px/1.2 var(--body); text-decoration: none; cursor: pointer; }
    @media (hover: hover) { nav :is(a, button):hover { text-decoration: underline; text-underline-offset: 5px; } }
    @media (max-width: 860px) { .wrap { grid-template-columns: minmax(0, 1fr); } img { width: 140px; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooter {
  protected readonly lang = inject(LangService);
  protected readonly store = inject(ContentStore);
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly links: SectionId[] = ['esprit', 'galerie', 'forfaits', 'inscription'];
  protected readonly email = TEAM_EMAIL;
  protected readonly demo = SITE_CONFIG.demo;
  protected readonly openTerms = openSiteTerms;
  protected readonly address = computed(() => plain(this.lang.pick(this.store.content().texts['pied.adresse'])));
  protected readonly mapLink = computed(() => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(this.address())}`);
  protected readonly mapFrame = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(`https://www.google.com/maps?output=embed&hl=${this.lang.lang()}&q=${encodeURIComponent(this.address())}`));
  readonly admin = output();
}
