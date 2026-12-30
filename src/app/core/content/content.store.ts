import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import published from '../../../config/published-content.json';
import { Backend } from '../backend/backend';
import { type ContentPatch, type Credit, type SectionId, mergeContent, readPatch } from './content.model';
import { DEFAULT_CONTENT } from './default-content';

/** Contenu affiché : l'origine, plus ce que l'équipe a publié ou est en train de modifier. */
@Injectable({ providedIn: 'root' })
export class ContentStore {
  private readonly backend = inject(Backend);
  /** Dernière version connue du serveur au moment de la mise en ligne, puis rafraîchie dans le navigateur. */
  readonly patch = signal<ContentPatch>(readPatch(published));
  readonly content = computed(() => mergeContent(DEFAULT_CONTENT, this.patch()));
  /** Vrai pendant l'édition : les sections masquées restent visibles, en transparence. */
  readonly editing = signal(false);

  readonly credits = computed<Credit[]>(() => {
    const c = this.content();
    const all = [...Object.values(c.photos), ...c.gallery, ...c.news.flatMap(n => n.photo ?? [])].flatMap(p => p.credit ?? []);
    return [...new Map(all.map(x => [x.url, x])).values()];
  });

  constructor() {
    if (isPlatformBrowser(inject(PLATFORM_ID))) void this.refresh();
  }

  async refresh(): Promise<void> {
    try {
      const raw = await this.backend.loadContent();
      // Rien de neuf depuis la mise en ligne : inutile de tout recalculer
      if (raw && !this.editing() && JSON.stringify(raw) !== JSON.stringify(published)) this.patch.set(readPatch(raw));
    } catch {
      // Serveur injoignable : la page garde le contenu de la dernière mise en ligne
    }
  }

  isHidden(id: string): boolean { return this.content().hidden.includes(id as SectionId); }
  /** Faux pour une section masquée ou vide. L'équipe voit tout pendant l'édition. */
  isShown(id: string): boolean {
    const c = this.content();
    return this.editing() || !(this.isHidden(id) || (id === 'galerie' && !c.gallery.length) || (id === 'nouvelles' && !c.news.length));
  }
}
