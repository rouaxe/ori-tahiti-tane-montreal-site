import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import type { SectionId } from '../../core/content/content.model';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';
import { EditableText } from '../atoms/editable-text';
import { Jump } from '../atoms/jump';

@Component({
   
  selector: 'footer[appFooter]',
  imports: [EditableText, Jump],
  template: `
    <div class="wrap">
      <img src="icons/logo-fond-sombre.svg" alt="‘Ori Tahiti Tāne Montréal" width="150" height="150" loading="lazy">
      <nav [attr.aria-label]="lang.ui('navFoot')">
        @for (l of links; track l) { @if (!store.isHidden(l)) { <a [appJump]="l"><span [appText]="'nav.' + l"></span></a> } }
        <button type="button" (click)="admin.emit()">{{ lang.ui('admin') }}</button>
      </nav>
      @if (store.credits().length) {
        <p>{{ lang.ui('photos') }}{{ lang.lang() === 'fr' ? ' : ' : ': ' }}@for (c of store.credits(); track c.url) { <a [href]="c.url" target="_blank" rel="noopener">{{ c.name }}</a>, }
          {{ lang.ui('licence') }} <a [href]="'https://creativecommons.org/licenses/by-sa/4.0/deed.' + lang.lang()" target="_blank" rel="noopener">CC BY-SA 4.0</a>, {{ lang.ui('cropped') }}.</p>
      }
    </div>
  `,
  styles: `
    :host { display: block; background: var(--ink); color: #FFF4DF; }
    .wrap { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px 40px; padding-block: 40px; }
    img { width: 150px; height: auto; }
    nav { display: flex; flex-wrap: wrap; }
    nav :is(a, button) { display: inline-flex; align-items: center; min-height: 44px; padding: 0 12px; background: none; border: 0; color: inherit; font: 400 16px/1.2 var(--body); text-decoration: none; cursor: pointer; }
    @media (hover: hover) { nav :is(a, button):hover { text-decoration: underline; text-underline-offset: 5px; } }
    p { flex-basis: 100%; font-size: 14px; }
    p a { display: inline-block; padding: 4px 0; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooter {
  protected readonly lang = inject(LangService);
  protected readonly store = inject(ContentStore);
  protected readonly links: SectionId[] = ['esprit', 'galerie', 'forfaits', 'conditions', 'inscription'];
  readonly admin = output();
}
