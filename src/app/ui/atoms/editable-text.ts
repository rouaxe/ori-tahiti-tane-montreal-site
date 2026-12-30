import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';

/** Un texte du site, dans la langue choisie, avec la mise en forme de l'équipe. Angular nettoie le HTML affiché. */
@Component({
   
  selector: 'span[appText]',
  template: '',
  host: {
    '[innerHTML]': 'html()',
    '[attr.data-edit]': 'store.editing() ? "text:" + key() : null',
    '[style.font-size.em]': 'size()',
    '[style.color]': 'entry().color || null',
    '[style.text-align]': 'entry().align || null',
    '[style.display]': 'entry().align ? "block" : null',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditableText {
  protected readonly store = inject(ContentStore);
  private readonly lang = inject(LangService);
  readonly key = input.required<string>({ alias: 'appText' });
  protected readonly entry = computed(() => this.store.content().texts[this.key()] ?? { fr: '', en: '' });
  protected readonly html = computed(() => this.lang.pick(this.entry()));
  protected readonly size = computed(() => { const s = this.entry().size; return s && s !== 100 ? s / 100 : null; });
}
