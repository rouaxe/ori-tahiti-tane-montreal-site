import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

export const MIN_PASSWORD = 12;

/** Mot de passe, avec un bouton pour l'afficher ou le masquer. */
@Component({
  selector: 'app-password',
  template: `
    <label [for]="name()">{{ label() }}</label>
    <div class="line">
      <input [id]="name()" [name]="name()" class="input" [type]="seen() ? 'text' : 'password'" [autocomplete]="fresh() ? 'new-password' : autocomplete()" [attr.minlength]="fresh() ? min : null" [attr.aria-describedby]="fresh() ? name() + '-h' : null" autocapitalize="none" spellcheck="false" required>
      <button type="button" class="k" [attr.aria-label]="(seen() ? 'Masquer : ' : 'Afficher : ') + label()" (click)="seen.set(!seen())">{{ seen() ? 'Masquer' : 'Afficher' }}</button>
    </div>
    @if (fresh()) { <p class="hint" [id]="name() + '-h'">Au moins {{ min }} caractères. Une phrase facile à retenir convient bien.</p> }
  `,
  styleUrl: './panel.css',
  styles: ':host { gap: 8px; } label { font-weight: 700; } .line { display: flex; gap: 8px; } .input { flex: 1; min-width: 0; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordField {
  readonly name = input.required<string>();
  readonly label = input('Mot de passe');
  readonly autocomplete = input('current-password');
  /** Vrai pour un mot de passe à choisir. */
  readonly fresh = input(false);
  protected readonly seen = signal(false);
  protected readonly min = MIN_PASSWORD;
}
