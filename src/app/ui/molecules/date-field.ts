import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, effect, inject, input, linkedSignal, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { isIsoDate } from '@shared/registration';
import { PrimeNG } from 'primeng/config';
import { DatePicker } from 'primeng/datepicker';
import { LangService } from '../../core/i18n/lang.service';
import type { UiKey } from '../../core/i18n/ui-strings';
import { CALENDAR } from './date-field.i18n';

export const toIso = (d: Date): string => `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Le calendrier de PrimeNG, en français et en anglais. La valeur échangée est « 2026-01-31 ». */
@Component({
  selector: 'app-date-field',
  imports: [DatePicker, FormsModule],
  template: `
    <div class="field" [class.bad]="error()" (input)="typed($event)">
      <label [for]="name()">{{ label() }}</label>
      <!-- Le calendrier n'existe que dans le navigateur : le HTML du serveur garde un champ simple -->
      @if (live()) { <p-datepicker [inputId]="name()" [ngModel]="date()" (ngModelChange)="set($event)" [ngModelOptions]="{ standalone: true }" dateFormat="yy-mm-dd" [placeholder]="lang.lang() === 'fr' ? 'aaaa-mm-jj' : 'yyyy-mm-dd'"
        [showIcon]="true" [showOnFocus]="false" [maxDate]="today" [defaultDate]="start()" appendTo="body" [fluid]="true" [showOtherMonths]="false" (onShow)="relabel()" (onMonthChange)="relabel()" (onYearChange)="relabel()" /> }
      @else { <input class="input" [id]="name()" [placeholder]="lang.lang() === 'fr' ? 'aaaa-mm-jj' : 'yyyy-mm-dd'" disabled> }
      @if (error(); as e) { <span class="err" [id]="name() + '-e'">{{ lang.ui(e) }}</span> }
    </div>
  `,
  styles: ':host { display: block; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateField {
  protected readonly lang = inject(LangService);
  readonly name = input.required<string>();
  readonly label = input.required<string>();
  readonly autocomplete = input('off');
  readonly startYear = input<number>();
  readonly error = input<UiKey>();
  readonly value = model<string>('');
  protected readonly live = signal(false);
  protected readonly today = new Date();
  protected readonly start = () => { const y = this.startYear(); return y ? (this.startDate ??= new Date(y, 0, 1)) : this.today; };
  private startDate?: Date;
  protected readonly date = linkedSignal<Date | null>(() => (this.value() ? new Date(this.value() + 'T00:00:00') : null));

  constructor() {
    const prime = inject(PrimeNG), host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    effect(() => prime.setTranslation(CALENDAR[this.lang.lang()]));
    const describe = () => {
      const i = host.querySelector('input');
      if (!i) return;
      i.setAttribute('autocomplete', this.autocomplete());
      i.setAttribute('aria-required', 'true');
      if (this.error()) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', this.name() + '-e'); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }
      host.querySelector('.p-datepicker-dropdown')?.setAttribute('aria-label', this.lang.lang() === 'fr' ? `Ouvrir le calendrier, ${this.label()}` : `Open the calendar, ${this.label()}`);
    };
    afterNextRender(() => this.live.set(true));
    effect(() => { this.live(); this.error(); this.lang.lang(); setTimeout(describe); });
  }

  /** PrimeNG ignore une date collée ou remplie par le navigateur, sans frappe au clavier : on la lit ici. */
  protected typed(e: Event) {
    const v = (e.target as HTMLInputElement).value.trim();
    if (isIsoDate(v) && v <= toIso(this.today)) setTimeout(() => this.value.set(v));
  }
  /** Les boutons « Mai » et « 2000 » se nomment par leur texte, pour la commande vocale (WCAG 2.5.3). */
  protected relabel() { setTimeout(() => document.querySelectorAll('.p-datepicker-select-month, .p-datepicker-select-year').forEach(b => b.removeAttribute('aria-label'))); }
  protected set(d: unknown) {
    const next = d instanceof Date && !Number.isNaN(d.getTime()) ? toIso(d) : '';
    if (next !== this.value()) this.value.set(next);
  }
}
