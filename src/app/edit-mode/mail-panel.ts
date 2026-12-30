import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { isEmail } from '@shared/registration';
import type { MailSettings } from '../core/backend/backend';
import { EditorStore } from './editor.store';

@Component({
  selector: 'app-mail-panel',
  template: `
    @if (s(); as m) {
      <p>À chaque inscription, deux courriels partent : une confirmation pour la personne, et un avis pour l’équipe. Aucune réponse de santé n’est écrite dans ces courriels.</p>
      <div class="f"><label for="notify">Courriel de l’équipe, pour les avis</label><input id="notify" class="input" type="email" [value]="m.notifyEmail" (input)="set({ notifyEmail: $any($event.target).value.trim() })"></div>
      <div class="f"><label for="pfr">Adresse, jour et heure de la pratique, en français</label><textarea id="pfr" class="input" rows="4" maxlength="1500" [value]="m.practiceInfo.fr" (input)="set({ practiceInfo: { fr: $any($event.target).value, en: m.practiceInfo.en } })"></textarea></div>
      <div class="f"><label for="pen">La même chose en anglais</label><textarea id="pen" class="input" rows="4" maxlength="1500" [value]="m.practiceInfo.en" (input)="set({ practiceInfo: { fr: m.practiceInfo.fr, en: $any($event.target).value } })"></textarea></div>
      <button type="button" class="k main" [disabled]="busy()" (click)="save()">Enregistrer les courriels</button>
    }
    <p class="warn" role="status">{{ message() }}</p>
  `,
  styleUrl: './panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MailPanel {
  private readonly editor = inject(EditorStore);
  protected readonly s = signal<MailSettings | null>(null);
  protected readonly message = signal('');
  protected readonly busy = signal(false);
  constructor() { void this.load(); }
  private async load() { try { this.s.set((await this.editor.admin()?.mailSettings()) ?? null); } catch (e) { this.message.set(this.editor.report(e, 'Les réglages n’ont pas pu être chargés.')); } }
  protected set(p: Partial<MailSettings>) { this.s.update(m => m && { ...m, ...p }); this.message.set(''); }
  protected async save() {
    const m = this.s();
    if (!m) return;
    if (m.notifyEmail && !isEmail(m.notifyEmail)) return this.message.set('Ce courriel semble incomplet.');
    this.busy.set(true);
    try { await this.editor.admin()?.saveMailSettings(m); this.message.set('Courriels enregistrés.'); } catch (e) { this.message.set(this.editor.report(e, 'Les réglages n’ont pas été enregistrés.')); } finally { this.busy.set(false); }
  }
}
