import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { framing } from '../../core/content/content.model';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';
import { EditableText } from '../atoms/editable-text';
import { Icon } from '../atoms/icon';
import { Reveal } from '../atoms/reveal';
import { GalleryViewer } from './gallery-viewer';

@Component({
   
  selector: 'section[appGallery]',
  imports: [EditableText, GalleryViewer, Icon, Reveal],
  template: `
    <div class="wrap">
      <div class="top">
        <div class="head" appReveal><h2><span appText="galerie.title"></span></h2><p><span appText="galerie.intro"></span></p></div>
        <button type="button" class="btn line" aria-haspopup="dialog" (click)="viewer().open(0)"><app-icon name="photo" />{{ lang.ui('seeAll', { n: photos().length }) }}</button>
      </div>
      <div class="grid">
        @for (p of photos().slice(0, 4); track $index) {
          <figure [appReveal]="$index">
            <button type="button" aria-haspopup="dialog" [attr.data-edit]="store.editing() ? 'gallery:' + $index : null" (click)="viewer().open($index)">
              <img [src]="p.src" [alt]="lang.pick(p.alt)" [style.object-position]="framing(p)" loading="lazy" decoding="async">
              @if ($index === 3 && more() > 0) { <span class="more"><b>+{{ more() }}</b><span>{{ lang.ui('more') }}</span></span> }
              @else { <span class="zoom">{{ lang.ui('enlarge') }}</span> }
            </button>
          </figure>
        }
      </div>
    </div>
    <app-gallery-viewer [photos]="photos()" />
    <ng-content />
  `,
  styles: `
    .top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 0 32px; margin-bottom: 40px; }
    .head { margin: 0 0 8px; }
    .grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); grid-auto-rows: 420px; gap: 12px; }
    figure { overflow: hidden; grid-column: span 5; }
    figure:nth-child(1) { grid-column: span 7; background: var(--leaf-soft); }
    figure:nth-child(4) { grid-column: span 7; background: var(--sand); }
    figure button { position: relative; display: block; width: 100%; height: 100%; padding: 0; border: 0; background: none; color: #fff; font: 700 17px var(--body); cursor: pointer; overflow: hidden; }
    figure button:focus-visible { outline: 4px solid var(--orange); outline-offset: -4px; }
    img { width: 100%; height: 100%; object-fit: cover; transition: transform 700ms var(--out); }
    figure:is(:nth-child(1), :nth-child(4)) img { mix-blend-mode: multiply; filter: grayscale(1) contrast(1.05) brightness(1.25); }
    .zoom { position: absolute; left: 0; bottom: 0; padding: 12px 20px; background: #F7A823; color: var(--ink); transform: translateY(101%); transition: transform 280ms var(--out); }
    button:focus-visible .zoom { transform: none; }
    .more { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 4px; background: rgb(36 25 15 / .66); font-size: 20px; transition: background-color 280ms ease; }
    .more b { font: 400 clamp(72px, 9vw, 132px)/1.1 var(--display); }
    @media (hover: hover) { figure:hover img { transform: scale(1.05); } button:hover .zoom { transform: none; } button:hover .more { background: rgb(47 82 48 / .86); } }
    @media (max-width: 860px) { .grid { grid-auto-rows: 260px; } figure:nth-child(n) { grid-column: 1 / -1; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Gallery {
  protected readonly store = inject(ContentStore);
  protected readonly framing = framing;
  protected readonly lang = inject(LangService);
  protected readonly viewer = viewChild.required(GalleryViewer);
  protected readonly photos = computed(() => this.store.content().gallery);
  protected readonly more = computed(() => this.photos().length - 4);
}
