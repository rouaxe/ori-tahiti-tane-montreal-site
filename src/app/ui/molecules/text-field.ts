import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, model } from '@angular/core';
import { LangService } from '../../core/i18n/lang.service';
import type { UiKey } from '../../core/i18n/ui-strings';

@Component({
  selector: 'app-text-field',
  template: `
    <div class="field" [class.bad]="error()">
      <label [for]="name()">{{ label() }}</label>
      @if (area()) {
        <textarea class="input" [id]="name()" [maxLength]="max()" [value]="value()" (input)="value.set($any($event.target).value)" [attr.aria-invalid]="error() ? 'true' : null" [attr.aria-describedby]="error() ? name() + '-e' : null"></textarea>
      } @else {
        <input class="input" [id]="name()" [type]="type()" [attr.autocomplete]="autocomplete()" [maxLength]="max()" [value]="value()" (input)="value.set($any($event.target).value)" aria-required="true" [attr.aria-invalid]="error() ? 'true' : null" [attr.aria-describedby]="error() ? name() + '-e' : null">
      }
      @if (error(); as e) { <span class="err" [id]="name() + '-e'">{{ lang.ui(e) }}</span> }
    </div>
  `,
  styles: ':host { display: block; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextField {
  protected readonly lang = inject(LangService);
  readonly name = input.required<string>();
  readonly label = input.required<string>();
  readonly type = input<'text' | 'tel' | 'email'>('text');
  readonly autocomplete = input('off');
  readonly area = input(false);
  readonly max = input(120);
  readonly error = input<UiKey>();
  readonly value = model<string>('');

  constructor() {
    // Texte écrit avant que la page ait fini de charger : le reprendre au lieu de l'effacer
    const early = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.querySelector<HTMLInputElement>('input, textarea')?.value;
    if (early) afterNextRender(() => this.value.set(early));
  }
}
