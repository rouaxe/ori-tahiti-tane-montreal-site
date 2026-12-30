import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, afterNextRender, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AccountStore } from '../../core/account.store';
import { closeOutside } from '../../core/close-outside';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';
import { SeoService } from '../../core/seo.service';
import { EditMode } from '../../edit-mode/edit-mode';
import { AccountDialog } from '../organisms/account-dialog';
import { Gallery } from '../organisms/gallery';
import { Hero } from '../organisms/hero';
import { News } from '../organisms/news';
import { Plans } from '../organisms/plans';
import { Raatira } from '../organisms/raatira';
import { RegistrationSection } from '../organisms/registration-section';
import { SiteFooter } from '../organisms/site-footer';
import { SiteHeader } from '../organisms/site-header';
import { SiteTerms } from '../organisms/site-terms';
import { Spirit } from '../organisms/spirit';
import { Terms } from '../organisms/terms';

@Component({
  selector: 'app-home',
  imports: [AccountDialog, EditMode, Gallery, Hero, News, Plans, Raatira, RegistrationSection, RouterOutlet, SiteFooter, SiteHeader, SiteTerms, Spirit, Terms],
  template: `
    <a class="skip" href="#contenu" (click)="skip($event)">{{ lang.ui('skip') }}</a>
    <div id="accueil">
      <header appHeader></header>
      <main id="contenu" tabindex="-1">
        @if (store.isShown('hero')) { <section appHero class="section" data-section="hero" [class.masked]="store.isHidden('hero')"></section> }
        @if (store.isShown('esprit')) { <section appSpirit id="esprit" class="section" data-section="esprit" [class.masked]="store.isHidden('esprit')"></section> }
        @if (store.isShown('raatira')) { <section appRaatira class="section on-dark" data-section="raatira" [class.masked]="store.isHidden('raatira')"></section> }
        @if (store.isShown('galerie')) { <section appGallery id="galerie" class="section" data-section="galerie" [class.masked]="store.isHidden('galerie')"></section> }
        @if (store.isShown('nouvelles')) { <section appNews id="nouvelles" class="section" data-section="nouvelles" [class.masked]="store.isHidden('nouvelles')"></section> }
        @if (store.isShown('forfaits')) { <section appPlans id="forfaits" class="section" data-section="forfaits" [class.masked]="store.isHidden('forfaits')"></section> }
        @if (store.isShown('conditions')) { <section appTerms id="conditions" class="section on-dark" data-section="conditions" [class.masked]="store.isHidden('conditions')"></section> }
        @if (store.isShown('inscription')) { <section appRegistration id="inscription" class="section" data-section="inscription" [class.masked]="store.isHidden('inscription')"></section> }
      </main>
      <footer appFooter class="on-dark" (admin)="openAdmin()"></footer>
    </div>
    <app-site-terms />
    @if (admin()) { @defer (on immediate) { <app-edit-mode (left)="admin.set(false)" /> } }
    @if (account.open()) { @defer (on immediate) { <app-account /> } }
    <router-outlet />
  `,
  styles: '#accueil { overflow: clip; } main:focus { outline: none; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  protected readonly lang = inject(LangService);
  protected readonly store = inject(ContentStore);
  private readonly doc = inject(DOCUMENT);
  protected readonly admin = signal(false);

  protected readonly account = inject(AccountStore);

  constructor() { inject(SeoService); afterNextRender(() => { this.account.start(); closeOutside(this.doc); }); }
  protected openAdmin() { this.admin.set(true); }
  protected skip(e: Event) { e.preventDefault(); this.doc.getElementById('contenu')?.focus(); }
}
