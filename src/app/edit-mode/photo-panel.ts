import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { Photo } from '../core/content/content.model';
import { EditorStore } from './editor.store';
import { MediaPicker } from './media-picker';
import { PhotoFields } from './photo-fields';

@Component({
  selector: 'app-photo-panel',
  imports: [MediaPicker, PhotoFields],
  template: `
    <app-media-picker [current]="photo().src" (picked)="replace($event)" />
    <app-photo-fields [photo]="photo()" (changed)="set($event)" />
    <button type="button" class="k" (click)="restore()">Remettre la photo d’origine</button>
  `,
  styleUrl: './panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoPanel {
  private readonly editor = inject(EditorStore);
  readonly key = input.required<string>();
  protected readonly photo = computed(() => this.editor.content().photos[this.key()]);
  protected set(p: Partial<Photo>) { const key = this.key(), now = this.photo(); this.editor.update('photos', `${key}.${Object.keys(p)[0]}`, all => { all[key] = { ...now, ...p }; }); }
  protected replace(p: Photo) { const key = this.key(); this.editor.update('photos', `${key}.src${p.src.slice(-60)}`, all => { all[key] = { src: p.src, alt: p.alt, x: p.x ?? 50, y: p.y ?? 30, ...(p.credit ? { credit: p.credit } : {}) }; }); }
  protected restore() { const key = this.key(); this.editor.update('photos', `${key}.reset`, all => { delete all[key]; }); }
}
