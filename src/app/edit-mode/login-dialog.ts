import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, output, signal, viewChild } from '@angular/core';
import { DomSanitizer, type SafeResourceUrl } from '@angular/platform-browser';
import { AdminError, type AdminBackend, type SignInStep } from '../core/backend/backend';
import { PasswordField } from '../ui/molecules/password-field';

type Step = 'password' | 'forgot' | 'reset' | 'new' | 'code' | 'enroll';

/** Entrée du mode édition : mot de passe, puis code à 6 chiffres du téléphone. */
@Component({
  selector: 'app-login',
  imports: [PasswordField],
  template: `
    <dialog #box aria-labelledby="log-t" [attr.data-stay]="reason() ? '' : null" (cancel)="$event.preventDefault(); cancelled.emit()">
      <form (submit)="submit($event)">
        <h2 id="log-t">Mode édition</h2>
        @switch (step()) {
          @case ('password') {
            <p>{{ reason() || 'Réservé à l’équipe du collectif.' }}</p>
            @if (admin().needsEmail) { <div class="f"><label for="adm-mail">Courriel</label><input id="adm-mail" name="email" class="input" type="email" autocomplete="username" required [value]="email()"></div> }
            <app-password name="adm-pass" [autocomplete]="admin().needsEmail ? 'current-password' : 'off'" />
            <button type="button" class="link" (click)="go('forgot')">Mot de passe oublié ?</button>
            @if (!admin().needsEmail) { <p class="hint">Version d’essai : le mot de passe de départ est <b>fenua</b>. N’écrivez pas un vrai mot de passe ici.</p> }
          }
          @case ('forgot') {
            <p>Écrivez le courriel de votre compte. Vous y recevrez un code pour choisir un nouveau mot de passe.</p>
            <div class="f"><label for="adm-mail">Courriel</label><input id="adm-mail" name="email" class="input" type="email" autocomplete="username" required [value]="email()"></div>
          }
          @case ('reset') {
            <p>Si un compte existe pour {{ email() }}, un code vient de partir. Regardez aussi dans les indésirables.</p>
            @if (!admin().needsEmail) { <p class="hint">Version d’essai : aucun courriel ne part. Le code est <b>123456</b>.</p> }
          }
          @case ('new') { <app-password name="adm-new" label="Nouveau mot de passe" [fresh]="true" /> }
          @case ('enroll') {
            <p>Première connexion : associez votre téléphone. Scannez ce code avec une application d’authentification, comme Google Authenticator ou Microsoft Authenticator.</p>
            <img class="qr" [src]="qr()" alt="Code QR à scanner" width="200" height="200">
            <p class="hint">Pas de caméra ? Entrez cette clé : <code>{{ secret() }}</code></p>
          }
          @case ('code') { <p>Ouvrez votre application d’authentification et recopiez le code.</p> }
        }
        @if (step() === 'reset' || step() === 'code' || step() === 'enroll') {
          <div class="f"><label for="adm-code">{{ step() === 'reset' ? 'Code reçu par courriel' : 'Code à 6 chiffres' }}</label><input id="adm-code" name="code" class="input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required [value]="''"></div>
        }
        <p class="warn" role="alert">{{ problem() }}</p>
        <div class="row"><button type="submit" class="k main" [disabled]="busy()">{{ busy() ? 'Vérification…' : step() === 'forgot' ? 'Recevoir le code' : step() === 'reset' ? 'Continuer' : step() === 'new' ? 'Enregistrer et entrer' : 'Entrer' }}</button>@if (step() === 'forgot' || step() === 'reset') { <button type="button" class="k" (click)="go('password')">Retour</button> }<button type="button" class="k" (click)="cancelled.emit()">Fermer</button></div>
      </form>
    </dialog>
  `,
  styleUrl: './panel.css',
  styles: `
    dialog { width: min(460px, 92vw); padding: 28px; border: 3px solid var(--ink); background: var(--card); color: var(--ink); }
    form { display: grid; gap: 16px; } h2 { font-size: 34px; text-transform: none; }
    .qr { width: 200px; height: 200px; background: #fff; } code { user-select: all; overflow-wrap: anywhere; font-size: 15px; }
    .link { justify-self: start; min-height: 44px; padding: 0; border: 0; background: none; color: var(--leaf); font: 700 16px/1.2 var(--body); text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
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
  protected readonly step = signal<Step>('password');
  protected readonly email = signal('');
  /** Vrai après « Mot de passe oublié » : il reste à en choisir un nouveau avant d'entrer. */
  private resetting = false;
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
      const admin = this.admin();
      switch (this.step()) {
        case 'password': this.email.set(get('email').trim()); this.resetting = false; this.follow(await admin.signIn(this.email(), get('adm-pass'))); break;
        case 'forgot': this.email.set(get('email').trim()); await admin.requestReset(this.email()); this.go('reset'); break;
        case 'reset': this.resetting = true; this.follow(await admin.verifyReset(this.email(), get('code'))); break;
        case 'new': await admin.changePassword(get('adm-new')); this.entered.emit(); break;
        default: await admin.verifyCode(get('code')); this.follow({ step: 'done' });
      }
    } catch (err) {
      this.problem.set(err instanceof AdminError ? err.message : 'Le serveur ne répond pas. Réessayez dans un moment.');
    } finally {
      this.busy.set(false);
    }
  }

  protected go(step: Step) {
    this.problem.set('');
    this.step.set(step);
    setTimeout(() => this.box().nativeElement.querySelector<HTMLElement>('input')?.focus());
  }
  private follow(r: SignInStep) {
    if (r.step === 'done') return this.resetting ? this.go('new') : this.entered.emit();
    // L'image du code QR est une donnée SVG produite par le serveur d'authentification, affichée comme image
    if (r.step === 'enroll') { this.qr.set(this.sanitizer.bypassSecurityTrustUrl(r.qr)); this.secret.set(r.secret); }
    this.go(r.step);
  }
}
