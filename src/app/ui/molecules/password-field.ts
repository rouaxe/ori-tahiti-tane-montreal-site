import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { LangService } from '../../core/i18n/lang.service';

export const MIN_PASSWORD = 12;

/** Mot de passe, avec un bouton pour l'afficher ou le masquer. */
@Component({
  selector: 'app-password',
  template: `
    <label [for]="name()">{{ label() }}</label>
    <div class="line">
      <input [id]="name()" [name]="name()" class="input" [type]="seen() ? 'text' : 'password'" [autocomplete]="fresh() ? 'new-password' : autocomplete()" [attr.minlength]="fresh() ? min : null" [attr.aria-describedby]="fresh() ? name() + '-h' : null" autocapitalize="none" spellcheck="false" required>
      <button type="button" class="k" [attr.aria-label]="lang.ui(seen() ? 'hide' : 'show') + ' : ' + label()" (click)="seen.set(!seen())">{{ lang.ui(seen() ? 'hide' : 'show') }}</button>
    </div>
    @if (fresh()) { <p class="hint" [id]="name() + '-h'">{{ lang.ui('pwHint', { n: min }) }}</p> }
  `,
  styleUrl: '../../edit-mode/panel.css',
  styles: ':host { gap: 8px; } label { font-weight: 700; } .line { display: flex; gap: 8px; } .input { flex: 1; min-width: 0; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordField {
  protected readonly lang = inject(LangService);
  readonly name = input.required<string>();
  readonly label = input('Mot de passe');
  readonly autocomplete = input('current-password');
  /** Vrai pour un mot de passe à choisir. */
  readonly fresh = input(false);
  protected readonly seen = signal(false);
  protected readonly min = MIN_PASSWORD;
}
