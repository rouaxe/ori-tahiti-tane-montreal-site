import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { formatPrice } from '@shared/registration';
import type { Plan } from '../../core/content/content.model';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';
import { RegistrationDraft } from '../../core/registration-draft';
import { EditableText } from '../atoms/editable-text';
import { Jump } from '../atoms/jump';

@Component({
   
  selector: 'li[appPlan]',
  imports: [EditableText, Jump],
  template: `
    <h3>{{ lang.pick(plan().name) }}</h3>
    <p class="price"><strong>{{ price() }}</strong> <b>{{ lang.ui('taxIn') }}</b> <span>{{ lang.pick(plan().unit) }}</span></p>
    <p>{{ lang.pick(plan().description) }}</p>
    <a class="btn" appJump="inscription" (jumped)="draft.planId.set(plan().id)"><span appText="forfaits.cta"></span><span class="sr"> : {{ lang.pick(plan().name) }}</span></a>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 14px; padding: 30px; border: 3px solid var(--ink); margin: 0 0 -3px -3px; transition: background-color 400ms ease; }
    .btn { margin-top: auto; }
    .price { display: grid; grid-template-columns: auto 1fr; grid-template-rows: 1fr auto; column-gap: 12px; align-items: end; }
    strong { grid-row: 1/3; font: 400 clamp(84px, 8vw, 100px)/1 var(--display); color: var(--leaf); white-space: nowrap; }
    b { font-weight: 800; font-size: 18px; line-height: 1.3; }
    .price span { grid-column: 2; padding-bottom: 12px; line-height: 1.3; }
    :host(.featured) { background: var(--orange); }
    :host(.featured) strong { color: var(--ink); }
    :host(.featured) .btn { --tone: var(--ink); }
    @media (hover: hover) { :host(:not(.featured):hover) { background: #F8F2E4; } }
  `,
  host: { '[class.featured]': 'plan().featured', '[attr.data-edit]': 'store.editing() ? "plan:" + plan().id : null', '[attr.tabindex]': 'store.editing() ? 0 : null' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanCard {
  protected readonly store = inject(ContentStore);
  protected readonly lang = inject(LangService);
  protected readonly draft = inject(RegistrationDraft);
  readonly plan = input.required<Plan>({ alias: 'appPlan' });
  protected readonly price = computed(() => formatPrice(this.plan().price, this.lang.lang()));
}
