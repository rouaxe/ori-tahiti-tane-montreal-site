import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { GalleryPhoto, Photo } from '../core/content/content.model';
import { EditorStore } from './editor.store';
import { MediaPicker, asGallery } from './media-picker';
import { PhotoFields } from './photo-fields';

@Component({
  selector: 'app-gallery-panel',
  imports: [MediaPicker, PhotoFields],
  template: `
    @if (photo(); as p) {
      <div class="row">
        <button type="button" class="k" (click)="go(null)">Toute la galerie</button>
        <button type="button" class="k" [disabled]="at() === 0" (click)="move(-1)">Avancer</button>
        <button type="button" class="k" [disabled]="at() === list().length - 1" (click)="move(1)">Reculer</button>
        <button type="button" class="k danger" (click)="remove()">Retirer</button>
      </div>
      <img class="big" [src]="p.src" alt="">
      <div class="f"><label for="cap-fr">Légende en français</label><input id="cap-fr" class="input" [value]="p.caption.fr" (input)="set({ caption: { fr: $any($event.target).value, en: p.caption.en } })"></div>
      <div class="f"><label for="cap-en">Légende en anglais</label><input id="cap-en" class="input" [value]="p.caption.en" (input)="set({ caption: { fr: p.caption.fr, en: $any($event.target).value } })"></div>
      <app-photo-fields [photo]="p" (changed)="set($event)" />
      <app-media-picker title="Remplacer la photo" [current]="p.src" (picked)="replace($event)" />
    } @else {
      <div class="f"><span class="l">{{ list().length }} photos, cliquez pour modifier</span>
        <div class="thumbs">@for (g of list(); track $index) { <button type="button" [attr.aria-label]="'Modifier la photo ' + ($index + 1) + ' : ' + g.caption.fr" (click)="go($index)"><img [src]="g.src" alt=""></button> }</div>
      </div>
      <app-media-picker title="Ajouter une photo" (picked)="add($event)" />
    }
  `,
  styleUrl: './panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryPanel {
  private readonly editor = inject(EditorStore);
  /** Rang de la photo, ou vide pour toute la galerie. */
  readonly key = input.required<string>();
  protected readonly list = computed(() => this.editor.content().gallery);
  protected readonly at = computed(() => (this.key() === '' ? -1 : Number(this.key())));
  protected readonly photo = computed<GalleryPhoto | undefined>(() => this.list()[this.at()]);
  protected go(i: number | null) { this.editor.target.set({ kind: 'gallery', key: i === null ? '' : String(i) }); }
  protected set(p: Partial<GalleryPhoto>) { const i = this.at(); this.editor.update('gallery', `g${i}.${Object.keys(p)[0]}`, l => { l[i] = { ...l[i], ...p }; }); }
  protected replace(p: Photo) { const i = this.at(); this.editor.update('gallery', `g${i}.src${Date.now()}`, l => { l[i] = asGallery(p); }); }
  protected add(p: Photo) { this.editor.update('gallery', `add${Date.now()}`, l => { l.push(asGallery(p)); }); this.go(this.list().length - 1); }
  protected move(d: number) { const i = this.at(); this.editor.update('gallery', `move${Date.now()}`, l => { l.splice(i + d, 0, ...l.splice(i, 1)); }); this.go(i + d); }
  protected remove() { const i = this.at(); this.editor.update('gallery', `del${Date.now()}`, l => { l.splice(i, 1); }); this.go(null); }
}
