import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { type GalleryPhoto, type Photo } from '../core/content/content.model';
import { DEFAULT_CONTENT } from '../core/content/default-content';
import { EditorStore } from './editor.store';

const KNOWN = [...new Map([...DEFAULT_CONTENT.gallery, ...Object.values(DEFAULT_CONTENT.photos)].map(p => [p.src, p])).values()];

/** Réduit la photo et la convertit en WebP. Le fichier d'origine et sa position GPS ne quittent jamais l'ordinateur. */
async function shrink(file: File): Promise<Blob | null> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height)), c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * k); c.height = Math.round(bitmap.height * k);
  c.getContext('2d')?.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(ok => c.toBlob(ok, 'image/webp', .84));
  return blob?.type === 'image/webp' ? blob : null;
}

@Component({
  selector: 'app-media-picker',
  template: `
    <div class="f"><span class="l">{{ title() }}</span>
      <div class="drop" [class.on]="over()" (dragover)="$event.preventDefault(); over.set(true)" (dragleave)="over.set(false)" (drop)="drop($event)">
        <button type="button" class="k main" [disabled]="busy()" (click)="file.click()">{{ busy() ? 'Envoi en cours…' : 'Téléverser une photo' }}</button><span>ou glissez-la ici</span>
        <input #file type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden (change)="take(file.files?.[0]); file.value = ''">
      </div>
      <p class="warn" role="status">{{ problem() }}</p>
    </div>
    <div class="f"><span class="l">Bibliothèque</span>
      <div class="thumbs">@for (p of library(); track p.src) { <button type="button" [attr.aria-pressed]="p.src === current()" [attr.aria-label]="'Choisir : ' + (p.alt.fr || 'photo ' + ($index + 1))" (click)="picked.emit(p)"><img [src]="p.src" alt="" loading="lazy"></button> }</div>
    </div>
  `,
  styleUrl: './panel.css',
  styles: '.drop { display: grid; justify-items: center; gap: 6px; padding: 16px; border: 2px dashed var(--line); } .drop.on { background: var(--leaf-pale); }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaPicker {
  private readonly editor = inject(EditorStore);
  readonly title = input('Nouvelle photo');
  readonly current = input('');
  readonly picked = output<Photo>();
  private readonly uploads = signal<string[]>([]);
  protected readonly over = signal(false);
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly library = computed<Photo[]>(() => {
    const used = new Map<string, Photo>([...this.editor.content().gallery, ...Object.values(this.editor.content().photos)].map(p => [p.src, p]));
    return [...this.uploads().map(src => used.get(src) ?? { src, alt: { fr: '', en: '' } }), ...KNOWN];
  });

  constructor() { void this.load(); }
  private async load() {
    try { this.uploads.set((await this.editor.admin()?.listPhotos()) ?? []); } catch (e) { this.problem.set(this.editor.report(e, 'La bibliothèque n’a pas pu être chargée.')); }
  }
  protected drop(e: DragEvent) { e.preventDefault(); this.over.set(false); void this.take(e.dataTransfer?.files[0]); }

  protected async take(file?: File) {
    if (!file || this.busy()) return;
    this.problem.set('');
    if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) return this.problem.set('Choisissez une photo JPG, PNG ou WebP. Sur iPhone, une photo HEIC doit d’abord être exportée en JPG.');
    this.busy.set(true);
    try {
      const blob = await shrink(file).catch(() => null);
      if (!blob) return this.problem.set('Cette photo n’a pas pu être ouverte ou convertie. Essayez avec Chrome, Edge ou Firefox.');
      const src = await this.editor.admin()?.uploadPhoto(blob);
      if (!src) return;
      this.uploads.update(u => [src, ...u]);
      this.picked.emit({ src, alt: { fr: '', en: '' } });
    } catch (e) {
      this.problem.set(this.editor.report(e, 'La photo n’a pas pu être envoyée. Réessayez.'));
    } finally {
      this.busy.set(false);
    }
  }
}

export const asGallery = (p: Photo): GalleryPhoto => ({ ...p, caption: (p as Partial<GalleryPhoto>).caption ?? { fr: '', en: '' } });
