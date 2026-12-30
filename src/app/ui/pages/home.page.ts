import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import type { SectionId } from '../../core/content/content.model';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';
import { SeoService } from '../../core/seo.service';
import { EditMode } from '../../edit-mode/edit-mode';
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
  imports: [EditMode, Gallery, Hero, News, Plans, Raatira, RegistrationSection, RouterOutlet, SiteFooter, SiteHeader, SiteTerms, Spirit, Terms],
  template: `
    <a class="skip" href="#contenu" (click)="skip($event)">{{ lang.ui('skip') }}</a>
    <div id="accueil">
      <header appHeader></header>
      <main id="contenu" tabindex="-1">
        @if (on('hero')) { <section appHero class="section" data-section="hero" [class.masked]="store.isHidden('hero')"></section> }
        @if (on('esprit')) { <section appSpirit id="esprit" class="section" data-section="esprit" [class.masked]="store.isHidden('esprit')"></section> }
        @if (on('raatira')) { <section appRaatira class="section on-dark" data-section="raatira" [class.masked]="store.isHidden('raatira')"></section> }
        @if (on('galerie') && (store.content().gallery.length || store.editing())) { <section appGallery id="galerie" class="section" data-section="galerie" [class.masked]="store.isHidden('galerie')"></section> }
        @if (on('nouvelles') && (store.content().news.length || store.editing())) { <section appNews id="nouvelles" class="section" data-section="nouvelles" [class.masked]="store.isHidden('nouvelles')"></section> }
        @if (on('forfaits')) { <section appPlans id="forfaits" class="section" data-section="forfaits" [class.masked]="store.isHidden('forfaits')"></section> }
        @if (on('conditions')) { <section appTerms id="conditions" class="section on-dark" data-section="conditions" [class.masked]="store.isHidden('conditions')"></section> }
        @if (on('inscription')) { <section appRegistration id="inscription" class="section" data-section="inscription" [class.masked]="store.isHidden('inscription')"></section> }
      </main>
      <footer appFooter class="on-dark" (admin)="openAdmin()"></footer>
    </div>
    <app-site-terms />
    @if (admin()) { @defer (on immediate) { <app-edit-mode (left)="admin.set(false)" /> } }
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
  private readonly shown = computed(() => { const hidden = this.store.content().hidden, all = this.store.editing(); return (id: SectionId) => all || !hidden.includes(id); });

  constructor() { inject(SeoService); }
  protected on(id: SectionId) { return this.shown()(id); }
  protected openAdmin() { this.admin.set(true); }
  protected skip(e: Event) { e.preventDefault(); this.doc.getElementById('contenu')?.focus(); }
}
