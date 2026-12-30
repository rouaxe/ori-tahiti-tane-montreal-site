import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { framing } from '../../core/content/content.model';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';

/** Une photo nommée du site (haut de page, ra‘atira). */
@Component({
  selector: 'app-photo',
  template: '<img [src]="photo().src" [alt]="lang.pick(photo().alt)" [style.object-position]="framing(photo())" [attr.loading]="eager() ? null : \'lazy\'" [attr.fetchpriority]="eager() ? \'high\' : null" decoding="async">',
  styles: ':host { display: block; overflow: hidden; } img { width: 100%; height: 100%; object-fit: cover; }',
  host: { '[attr.data-edit]': 'store.editing() ? "photo:" + key() : null', '[attr.tabindex]': 'store.editing() ? 0 : null' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditablePhoto {
  protected readonly store = inject(ContentStore);
  protected readonly lang = inject(LangService);
  readonly key = input.required<string>();
  readonly eager = input(false);
  protected readonly framing = framing;
  protected readonly photo = computed(() => this.store.content().photos[this.key()]);
}
