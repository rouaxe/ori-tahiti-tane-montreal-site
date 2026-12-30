import { ChangeDetectionStrategy, Component, inject, input, model } from '@angular/core';
import { LangService } from '../../core/i18n/lang.service';
import type { UiKey } from '../../core/i18n/ui-strings';

@Component({
  selector: 'app-check',
  template: `
    <div class="box" [class.bad]="error()">
      <label [for]="name()"><input type="checkbox" [id]="name()" [checked]="value()" (change)="value.set($any($event.target).checked)" aria-required="true" [attr.aria-invalid]="error() ? 'true' : null" [attr.aria-describedby]="error() ? name() + '-e' : null"><span><ng-content /></span></label>
      @if (error(); as e) { <span class="err" [id]="name() + '-e'">{{ lang.ui(e) }}</span> }
    </div>
  `,
  styles: `
    :host { display: block; }
    label { display: grid; grid-template-columns: 28px 1fr; gap: 14px; cursor: pointer; }
    input { width: 26px; height: 26px; margin: 2px 0 0; accent-color: var(--leaf); }
    input:focus-visible { outline: 3px solid var(--ink); }
    .bad { padding: 14px 14px 14px 20px; background: var(--error-bg); box-shadow: inset 6px 0 0 var(--error); }
    .err { margin: 8px 0 0 42px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckField {
  protected readonly lang = inject(LangService);
  readonly name = input.required<string>();
  readonly error = input<UiKey>();
  readonly value = model(false);
}
