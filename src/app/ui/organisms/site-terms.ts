import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SITE_TERMS } from '../../core/content/default-content';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';
import { EditableText } from '../atoms/editable-text';
import { Icon } from '../atoms/icon';

const ID = 'conditions-du-site';
export const openSiteTerms = () => (document.getElementById(ID) as HTMLDialogElement).showModal();

/** Fenêtre des conditions : abonnements, santé, vie privée et crédits photo, obligatoires pour les images CC BY-SA. */
@Component({
  selector: 'app-site-terms',
  imports: [EditableText, Icon],
  template: `
    <dialog #box [id]="id" aria-labelledby="cgu-t" closedby="any">
      <div class="in">
        <div class="top"><h2 id="cgu-t">{{ lang.ui('siteTerms') }}</h2><button type="button" [attr.aria-label]="lang.ui('close')" (click)="box.close()"><app-icon name="close" /></button></div>
        @for (k of parts; track k) { <section><h3><span [appText]="k + '.title'"></span></h3><p><span [appText]="k + '.text'"></span></p></section> }
        @if (store.credits().length) {
          <section><h3>{{ lang.ui('photoCredits') }}</h3>
            <p>@for (c of store.credits(); track c.url) { <a [href]="c.url" target="_blank" rel="noopener">{{ c.name }}</a>, }
              {{ lang.ui('licence') }} <a [href]="'https://creativecommons.org/licenses/by-sa/4.0/deed.' + lang.lang()" target="_blank" rel="noopener">CC BY-SA 4.0</a>, {{ lang.ui('cropped') }}.</p></section>
        }
      </div>
    </dialog>
  `,
  styles: `
    dialog { width: min(680px, 92vw); max-height: 84dvh; margin: auto; padding: 0; border: 3px solid var(--ink); background: var(--card); color: var(--ink); overflow-y: auto; overscroll-behavior: contain; }
    dialog::backdrop { background: rgb(36 25 15 / .62); }
    .in { display: grid; gap: 24px; padding: 0 clamp(20px, 4vw, 36px) 32px; }
    .top { position: sticky; top: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 0; background: var(--card); border-bottom: 3px solid var(--ink); }
    h2 { font-size: clamp(28px, 4vw, 38px); }
    h3 { font-size: 22px; }
    p { margin-top: 6px; overflow-wrap: anywhere; }
    button { flex: none; display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; background: var(--leaf); color: #fff; cursor: pointer; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteTerms {
  protected readonly lang = inject(LangService);
  protected readonly store = inject(ContentStore);
  protected readonly id = ID;
  protected readonly parts = SITE_TERMS;
}
