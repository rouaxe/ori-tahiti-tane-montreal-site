import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { AdminError, type AdminBackend } from '../core/backend/backend';

/** Entrée du mode édition : mot de passe, puis code à 6 chiffres du téléphone. */
@Component({
  selector: 'app-login',
  template: `
    <dialog #box aria-labelledby="log-t" (cancel)="$event.preventDefault(); cancelled.emit()">
      <form (submit)="submit($event)">
        <h2 id="log-t">Mode édition</h2>
        @if (step() === 'password') {
          <p>{{ reason() || 'Réservé à l’équipe du collectif.' }}</p>
          @if (admin().needsEmail) { <div class="f"><label for="adm-mail">Courriel</label><input id="adm-mail" name="email" class="input" type="email" autocomplete="username" required #mail></div> }
          <div class="f"><label for="adm-pass">Mot de passe</label><input id="adm-pass" name="password" class="input" type="password" [autocomplete]="admin().needsEmail ? 'current-password' : 'off'" required></div>
          @if (!admin().needsEmail) { <p class="hint">Version d’essai : le mot de passe est <b>fenua</b>. N’écrivez pas un vrai mot de passe ici.</p> }
        } @else {
          @if (step() === 'enroll') {
            <p>Première connexion : associez votre téléphone. Scannez ce code avec une application d’authentification, comme Google Authenticator ou Microsoft Authenticator.</p>
            <img class="qr" [src]="qr()" alt="Code QR à scanner" width="200" height="200">
            <p class="hint">Pas de caméra ? Entrez cette clé : <code>{{ secret() }}</code></p>
          } @else { <p>Ouvrez votre application d’authentification et recopiez le code.</p> }
          <div class="f"><label for="adm-code">Code à 6 chiffres</label><input id="adm-code" name="code" class="input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></div>
        }
        <p class="warn" role="alert">{{ problem() }}</p>
        <div class="row"><button type="submit" class="k main" [disabled]="busy()">{{ busy() ? 'Vérification…' : 'Entrer' }}</button><button type="button" class="k" (click)="cancelled.emit()">Fermer</button></div>
      </form>
    </dialog>
  `,
  styleUrl: './panel.css',
  styles: `
    dialog { width: min(460px, 92vw); padding: 28px; border: 3px solid var(--ink); background: var(--card); color: var(--ink); }
    dialog::backdrop { background: rgb(36 25 15 / .62); }
    form { display: grid; gap: 16px; } h2 { font-size: 34px; text-transform: none; }
    .qr { width: 200px; height: 200px; background: #fff; } code { user-select: all; overflow-wrap: anywhere; font-size: 15px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginDialog {
  private readonly sanitizer = inject(DomSanitizer);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly admin = input.required<AdminBackend>();
  readonly reason = input('');
  readonly entered = output();
  readonly cancelled = output();
  protected readonly step = signal<'password' | 'code' | 'enroll'>('password');
  protected readonly qr = signal<SafeResourceUrl | string>('');
  protected readonly secret = signal('');
  protected readonly problem = signal('');
  protected readonly busy = signal(false);

  constructor() { afterNextRender(() => this.box().nativeElement.showModal()); }

  protected async submit(e: Event) {
    e.preventDefault();
    if (this.busy()) return;
    const data = new FormData(e.target as HTMLFormElement), get = (k: string) => String(data.get(k) ?? '');
    this.busy.set(true);
    this.problem.set('');
    try {
      if (this.step() === 'password') {
        const r = await this.admin().signIn(get('email').trim(), get('password'));
        if (r.step === 'done') return this.entered.emit();
        // L'image du code QR est une donnée SVG produite par le serveur d'authentification, affichée comme image
        if (r.step === 'enroll') { this.qr.set(this.sanitizer.bypassSecurityTrustUrl(r.qr)); this.secret.set(r.secret); }
        this.step.set(r.step);
        setTimeout(() => document.getElementById('adm-code')?.focus());
      } else {
        await this.admin().verifyCode(get('code'));
        this.entered.emit();
      }
    } catch (err) {
      this.problem.set(err instanceof AdminError ? err.message : 'Le serveur ne répond pas. Réessayez dans un moment.');
    } finally {
      this.busy.set(false);
    }
  }
}
