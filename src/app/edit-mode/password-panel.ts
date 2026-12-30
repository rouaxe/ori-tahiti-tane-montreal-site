import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { EditorStore } from './editor.store';
import { PasswordField } from '../ui/molecules/password-field';

@Component({
  selector: 'app-password-panel',
  imports: [PasswordField],
  template: `
    <form (submit)="save($event)">
      <app-password name="pw-now" label="Mot de passe actuel" />
      <app-password name="pw-new" label="Nouveau mot de passe" [fresh]="true" />
      <button type="submit" class="k main" [disabled]="busy()">{{ busy() ? 'Envoi…' : 'Changer le mot de passe' }}</button>
      <p role="status" [class.warn]="!done()">{{ message() }}</p>
    </form>
  `,
  styleUrl: './panel.css',
  styles: 'form { display: grid; gap: 20px; justify-items: start; } app-password { width: 100%; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordPanel {
  private readonly editor = inject(EditorStore);
  protected readonly message = signal('');
  protected readonly done = signal(false);
  protected readonly busy = signal(false);
  protected async save(e: Event) {
    e.preventDefault();
    const form = e.target as HTMLFormElement, data = new FormData(form);
    this.busy.set(true); this.done.set(false); this.message.set('');
    try {
      await this.editor.admin()?.changePassword(String(data.get('pw-new')), String(data.get('pw-now')));
      form.reset();
      this.done.set(true);
      this.message.set('Mot de passe changé.');
    } catch (err) { this.message.set(this.editor.report(err, 'Le mot de passe n’a pas été changé. Réessayez.')); } finally { this.busy.set(false); }
  }
}
