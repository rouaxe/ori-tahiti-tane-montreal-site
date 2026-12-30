import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, model } from '@angular/core';
import { LangService } from '../../core/i18n/lang.service';
import type { UiKey } from '../../core/i18n/ui-strings';

export interface Choice { value: string; label: string }

/** Une question et ses réponses, en boutons radio natifs. */
@Component({
  selector: 'app-choice',
  template: `
    <div class="row" role="radiogroup" [attr.aria-labelledby]="name() + '-q'" [attr.aria-describedby]="error() ? name() + '-e' : null" [attr.aria-invalid]="error() ? 'true' : null" aria-required="true" [class.bad]="error()">
      <p [id]="name() + '-q'"><ng-content /></p>
      <div class="answers">
        @for (c of choices(); track c.value) {
          <label class="fill"><input type="radio" [id]="$first ? name() : name() + '-' + $index" [name]="name()" [value]="c.value" [checked]="value() === c.value" (change)="value.set(c.value)">{{ c.label }}</label>
        }
      </div>
      @if (error(); as e) { <span class="err" [id]="name() + '-e'">{{ lang.ui(e) }}</span> }
    </div>
  `,
  styles: `
    :host { display: block; }
    .row { display: flex; flex-wrap: wrap; gap: 12px 28px; align-items: center; justify-content: space-between; padding: 16px 0; border-top: 1px solid var(--line); }
    p { flex: 1 1 340px; }
    .answers { display: flex; flex-wrap: wrap; gap: 8px; }
    label { --hover-bg: var(--leaf-pale); --hover-ink: var(--ink); position: relative; display: inline-flex; align-items: center; justify-content: center; min-height: 48px; min-width: 78px; padding: 6px 18px; border: 2px solid var(--line); font-weight: 600; cursor: pointer; }
    label:active { transform: scale(.97); }
    input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
    label:has(:checked) { background-color: var(--leaf); border-color: var(--leaf); color: #fff; }
    label:has(:checked)::before { content: '✓' / ''; margin-right: 8px; }
    label:has(:focus-visible) { outline: 3px solid currentColor; outline-offset: 3px; }
    label:has(:checked):has(:focus-visible) { outline-color: var(--ink); }
    .bad { background: var(--error-bg); box-shadow: inset 6px 0 0 var(--error); padding-inline: 20px 14px; }
    .bad label { border-color: var(--error); }
    .err { flex: 1 0 100%; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChoiceQuestion {
  protected readonly lang = inject(LangService);
  readonly name = input.required<string>();
  readonly choices = input.required<Choice[]>();
  readonly error = input<UiKey>();
  readonly value = model<string>('');

  constructor() {
    // Réponse choisie avant que la page ait fini de charger
    const early = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.querySelector<HTMLInputElement>('input:checked')?.value;
    if (early) afterNextRender(() => this.value.set(early));
  }
}
