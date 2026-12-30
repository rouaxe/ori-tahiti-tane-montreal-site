import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { NewsItem, Photo } from '../core/content/content.model';
import { EditorStore } from './editor.store';
import { MediaPicker } from './media-picker';
import { PhotoFields } from './photo-fields';
import { RichInput } from './rich-input';

@Component({
  selector: 'app-news-panel',
  imports: [MediaPicker, PhotoFields, RichInput],
  template: `
    @if (item(); as n) {
      <app-rich-input label="Titre en français" [value]="n.title.fr" (changed)="text('title', 'fr', $event)" />
      <app-rich-input label="Texte en français" [value]="n.text.fr" (changed)="text('text', 'fr', $event)" />
      <app-rich-input label="Titre en anglais" lang="en" [value]="n.title.en" (changed)="text('title', 'en', $event)" />
      <app-rich-input label="Texte en anglais" lang="en" [value]="n.text.en" (changed)="text('text', 'en', $event)" />
      @if (n.photo; as p) { <app-photo-fields [photo]="p" (changed)="set({ photo: { ...p, ...$event } })" /><button type="button" class="k danger" (click)="noPhoto()">Enlever l’image</button> }
      <app-media-picker [title]="n.photo ? 'Changer l’image' : 'Ajouter une image'" [current]="n.photo?.src ?? ''" (picked)="photo($event)" />
      <div class="row"><button type="button" class="k" [disabled]="at() === 0" (click)="move(-1)">Monter</button><button type="button" class="k" [disabled]="at() === count() - 1" (click)="move(1)">Descendre</button><button type="button" class="k danger" (click)="remove()">Supprimer</button></div>
    }
  `,
  styleUrl: './panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewsPanel {
  private readonly editor = inject(EditorStore);
  readonly key = input.required<string>();
  protected readonly count = computed(() => this.editor.content().news.length);
  protected readonly at = computed(() => this.editor.content().news.findIndex(n => n.id === this.key()));
  protected readonly item = computed<NewsItem | undefined>(() => this.editor.content().news[this.at()]);
  protected set(p: Partial<NewsItem>, tag = Object.keys(p)[0]) { const i = this.at(); this.editor.update('news', `${this.key()}.${tag}`, l => { l[i] = { ...l[i], ...p }; }); }
  protected text(part: 'title' | 'text', lang: 'fr' | 'en', v: string) { const n = this.item(); if (n) this.set({ [part]: { ...n[part], [lang]: v } }, part + lang); }
  protected photo(p: Photo) { this.set({ photo: { src: p.src, alt: p.alt, x: p.x ?? 50, y: p.y ?? 30, ...(p.credit ? { credit: p.credit } : {}) } }, `src${Date.now()}`); }
  protected noPhoto() { const i = this.at(); this.editor.update('news', `nophoto${Date.now()}`, l => { delete l[i].photo; }); }
  protected move(d: number) { const i = this.at(); this.editor.update('news', `move${Date.now()}`, l => { l.splice(i + d, 0, ...l.splice(i, 1)); }); }
  protected remove() { const i = this.at(); this.editor.update('news', `del${Date.now()}`, l => { l.splice(i, 1); }); this.editor.target.set({ kind: 'section', key: 'nouvelles' }); }
}
