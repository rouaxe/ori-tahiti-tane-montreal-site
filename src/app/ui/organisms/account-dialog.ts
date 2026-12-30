import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { type Period, left, periodState } from '@shared/periods';
import { formatPrice } from '@shared/registration';
import { AccountStore } from '../../core/account.store';
import { type Account, Backend, type MemberBackend, MemberError, type Person } from '../../core/backend/backend';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';
import type { UiKey } from '../../core/i18n/ui-strings';
import { ScrollService } from '../../core/scroll.service';
import { Icon } from '../atoms/icon';
import { PasswordField } from '../molecules/password-field';

type View = 'wait' | 'signin' | 'signup' | 'forgot' | 'code' | 'new' | 'home' | 'pay' | 'settings';
const STATE: Record<ReturnType<typeof periodState>, UiKey> = { 'a-payer': 'sDue', 'en-cours': 'sRunning', epuise: 'sEmpty', termine: 'sEnded' };

/** Compte d'un membre : connexion, séances restantes, paiement et réglages. Chargé seulement à la demande. */
@Component({
  selector: 'app-account',
  imports: [Icon, PasswordField],
  template: `
    <dialog #box aria-labelledby="acc-t" (close)="store.close()">
      <div class="top"><h2 id="acc-t" tabindex="-1">{{ lang.ui(title()) }}</h2><button type="button" class="x" [attr.aria-label]="lang.ui('close')" (click)="box.close()"><app-icon name="close" /></button></div>
      @switch (view()) {
        @case ('wait') { <p>{{ lang.ui('wait') }}</p> }
        @case ('home') {
          @if (account(); as a) {
            @for (p of a.people; track p.id) {
              @let now = p.periods[0]; @let state = stateOf(now);
              <section class="card">
                <div class="line"><h3>{{ p.name }}</h3><span class="tag" [class.ok]="state === 'en-cours'">{{ lang.ui(label[state]) }}</span></div>
                <p class="plan">{{ planName(now) }}</p>
                <p class="count"><b>{{ leftOf(now) }}</b> {{ lang.ui(leftOf(now) < 2 ? 'leftOne' : 'leftOf', { n: now.sessions }) }}</p>
                @if (now.paidAt) { <p>{{ lang.ui('paidOn', { date: day(now.paidAt) }) }}@if (now.endsOn) {. {{ lang.ui('until', { date: day(now.endsOn) }) }}}.</p> }
                @if (state !== 'en-cours') {
                  <fieldset><legend>{{ lang.ui(state === 'a-payer' ? 'dueHint' : 'choosePlan') }}</legend>
                    @for (pl of plans(); track pl.id) {
                      <label class="opt"><input type="radio" [name]="'plan-' + p.id" [value]="pl.id" [checked]="pl.id === chosen(p)" (change)="choice.set({ person: p.id, plan: pl.id })"><span>{{ lang.pick(pl.name) }}</span><b>{{ price(pl.price, lang.lang()) }} <small>{{ lang.ui('taxIn') }}</small></b></label>
                    }
                  </fieldset>
                  <button type="button" class="btn" [disabled]="busy()" (click)="pay(p)">{{ lang.ui('pay', { price: due(p) }) }}</button>
                }
                <button type="button" class="link" aria-haspopup="dialog" (click)="showHistory(p)">{{ lang.ui('history') }}</button>
              </section>
            } @empty { <p>{{ lang.ui('noPlan', { email: a.email }) }}</p><button type="button" class="btn" (click)="toForm()">{{ lang.ui('goForm') }}</button> }
            <p role="status" [class.good]="good()" [class.warn]="!good()">{{ message() }}</p>
            <div class="row"><button type="button" class="k" (click)="go('settings')">{{ lang.ui('settings') }}</button><button type="button" class="k" (click)="leave()">{{ lang.ui('signOut') }}</button></div>
          }
        }
        @case ('pay') {
          <p>{{ lang.ui('payTrialHint', { price: paying()?.price ?? '' }) }}</p>
          <p role="alert" class="warn">{{ message() }}</p>
          <div class="row"><button type="button" class="k main" [disabled]="busy()" (click)="payTrial()">{{ lang.ui('payOk') }}</button><button type="button" class="k" (click)="go('home')">{{ lang.ui('cancel') }}</button></div>
        }
        @case ('settings') {
          <form (submit)="submit($event, 'email')">
            <div class="f"><label for="acc-new">{{ lang.ui('newEmail') }}</label><input id="acc-new" name="email" class="input" type="email" autocomplete="email" required></div>
            <button type="submit" class="k main" [disabled]="busy()">{{ lang.ui('changeEmail') }}</button>
          </form>
          <form (submit)="submit($event, 'password')">
            @if (!fromGoogle()) { <app-password name="acc-now" [label]="lang.ui('passwordNow')" /> }
            <app-password name="acc-fresh" [label]="lang.ui('passwordNew')" [fresh]="true" />
            <button type="submit" class="k main" [disabled]="busy()">{{ lang.ui('changePassword') }}</button>
          </form>
          <p role="status" [class.good]="good()" [class.warn]="!good()">{{ message() }}</p>
          <button type="button" class="k" (click)="go('home')">{{ lang.ui('back') }}</button>
        }
        @default {
          <form (submit)="submit($event)">
            @switch (view()) {
              @case ('signin') { <p>{{ lang.ui('signInHint') }}</p> @if (demo) { <p class="hint">{{ lang.ui('accDemo') }}</p> } }
              @case ('signup') { <p>{{ lang.ui('createHint') }}</p> }
              @case ('forgot') { <p>{{ lang.ui('forgotHint') }}</p> }
              @case ('code') { <p>{{ lang.ui('codeSent', { email: email() }) }}</p> @if (demo) { <p class="hint">{{ lang.ui('codeDemo') }}</p> } }
            }
            @if (view() === 'signin' || view() === 'signup' || view() === 'forgot') { <div class="f"><label for="acc-mail">{{ lang.ui('email') }}</label><input id="acc-mail" name="email" class="input" type="email" autocomplete="email" required [value]="email()"></div> }
            @if (view() === 'signin') { <app-password name="acc-pass" [label]="lang.ui('password')" /><button type="button" class="link" (click)="go('forgot')">{{ lang.ui('forgot') }}</button> }
            @if (view() === 'signup' || view() === 'new') { <app-password name="acc-fresh" [label]="lang.ui(view() === 'new' ? 'passwordNew' : 'password')" [fresh]="true" /> }
            @if (view() === 'code') { <div class="f"><label for="acc-code">{{ lang.ui('code') }}</label><input id="acc-code" name="code" class="input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></div> }
            <p role="alert" class="warn">{{ message() }}</p>
            <div class="row"><button type="submit" class="k main" [disabled]="busy()">{{ lang.ui(busy() ? 'wait' : action()) }}</button>
              @if (view() === 'signin') { <button type="button" class="k" (click)="go('signup')">{{ lang.ui('createAccount') }}</button> } @else if (view() !== 'new') { <button type="button" class="k" (click)="go('signin')">{{ lang.ui('back') }}</button> }</div>
            @if (google() && (view() === 'signin' || view() === 'signup')) { <button type="button" class="k google" [disabled]="busy()" (click)="withGoogle()">{{ lang.ui('google') }}</button> @if (demo) { <p class="hint">{{ lang.ui('googleDemo') }}</p> } }
          </form>
        }
      }
    </dialog>
    <!-- Par-dessus le compte, qui reste ouvert -->
    <dialog #past class="past" aria-labelledby="acc-h" (close)="opened.set(null)">
      @if (opened(); as p) {
        <div class="inner">
          <div class="top"><h2 id="acc-h">{{ lang.ui('history') }}</h2><button type="button" class="x" [attr.aria-label]="lang.ui('close')" (click)="past.close()"><app-icon name="close" /></button></div>
          <p class="plan">{{ p.name }}</p>
          <ul>@for (h of p.periods; track h.id) { <li><b>{{ planName(h) }}</b>, {{ price(h.price, lang.lang()) }}, {{ day(h.startsOn) }} <span class="tag" [class.ok]="stateOf(h) === 'en-cours'">{{ lang.ui(label[stateOf(h)]) }}</span><br>{{ lang.ui('classes') }} : @for (d of h.attended; track d) { {{ day(d) }}{{ $last ? '' : ', ' }} } @empty { {{ lang.ui('none') }} }</li> }</ul>
        </div>
      }
    </dialog>
  `,
  styleUrl: '../../edit-mode/panel.css',
  styles: `
    dialog { width: min(600px, 94vw); max-height: 88dvh; margin: auto; padding: 0 clamp(18px, 4vw, 32px) 28px; border: 3px solid var(--ink); background: var(--card); color: var(--ink); overflow-y: auto; overscroll-behavior: contain; }
    dialog[open] { display: grid; gap: 18px; align-content: start; }
    .top { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 14px 0; background: var(--card); border-bottom: 3px solid var(--ink); }
    h2 { font-size: clamp(28px, 4vw, 38px); text-transform: none; } h2:focus { outline: none; } h3 { font-size: 24px; }
    .x { flex: none; display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; background: var(--leaf); color: #fff; cursor: pointer; }
    form { display: grid; gap: 16px; } form + form { padding-top: 18px; border-top: 1px solid var(--sand); } form > .k { justify-self: start; }
    .link { justify-self: start; min-height: 44px; padding: 0; border: 0; background: none; color: var(--leaf); font: 700 16px/1.2 var(--body); text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
    form > .google { justify-self: stretch; }
    .card { display: grid; gap: 12px; justify-items: start; padding: 18px; border: 2px solid var(--line); }
    .line { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; width: 100%; }
    .tag { padding: 4px 10px; background: var(--error); color: #fff; font-weight: 700; font-size: 15px; white-space: nowrap; } .tag.ok { background: var(--leaf); }
    .plan { font-weight: 700; } .count b { font: 400 44px/1.2 var(--display); color: var(--leaf); margin-right: 4px; }
    fieldset { display: grid; gap: 8px; width: 100%; } legend { margin-bottom: 8px; padding: 0; }
    .opt { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 6px 14px; border: 2px solid var(--line); cursor: pointer; } .opt span { flex: 1; } .opt:has(:checked) { border-color: var(--leaf); background: var(--leaf-pale); } .opt input { width: 22px; height: 22px; accent-color: var(--leaf); }
    dialog.past { padding: 0; } .past .inner { display: grid; gap: 14px; padding: 0 clamp(18px, 4vw, 32px) 28px; } .past li { padding: 14px 0; border-top: 1px solid var(--sand); }
    .good { color: var(--leaf); font-weight: 700; } .good:empty { display: none; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountDialog {
  protected readonly lang = inject(LangService);
  protected readonly store = inject(AccountStore);
  private readonly backend = inject(Backend);
  private readonly content = inject(ContentStore);
  private readonly scroll = inject(ScrollService);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  private readonly past = viewChild.required<ElementRef<HTMLDialogElement>>('past');
  private member?: MemberBackend;
  protected readonly demo = this.backend.demo;
  protected readonly label = STATE;
  protected readonly stateOf = periodState;
  protected readonly leftOf = left;
  protected readonly price = formatPrice;
  protected readonly view = signal<View>('wait');
  protected readonly account = signal<Account | null>(null);
  protected readonly email = signal('');
  protected readonly google = signal(false);
  protected readonly fromGoogle = signal(false);
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly good = signal(false);
  protected readonly opened = signal<Person | null>(null);
  protected readonly choice = signal<{ person: string; plan: string } | null>(null);
  protected readonly paying = signal<{ person: string; price: string } | null>(null);
  protected readonly plans = computed(() => this.content.content().plans);
  /** À quoi sert le prochain code reçu par courriel. */
  private codeFor: 'signup' | 'recovery' | 'email_change' = 'signup';

  protected readonly title = computed<UiKey>(() => { const v = this.view(); return v === 'signup' ? 'createAccount' : v === 'forgot' || v === 'new' ? 'passwordNew' : v === 'pay' ? 'payTrial' : v === 'signin' || v === 'code' ? 'signIn' : v === 'settings' ? 'settings' : 'myAccount'; });
  protected readonly action = computed<UiKey>(() => { const v = this.view(); return v === 'signup' ? 'createAccount' : v === 'forgot' ? 'getCode' : v === 'code' ? 'next' : v === 'new' ? 'save' : 'signIn'; });

  constructor() {
    afterNextRender(() => { this.box().nativeElement.showModal(); void this.start(); });
  }
  private async start() {
    const back = new URLSearchParams(location.search).has('code');
    try {
      this.member = await this.backend.member();
      void this.member.googleReady().then(g => this.google.set(g));
      if (this.backend.hasMember() || back) await this.home(); else this.go('signin');
    } catch (e) { this.go('signin'); if (!(e instanceof MemberError && e.key === 'accSession')) this.fail(e); }
  }

  protected go(v: View) { this.message.set(''); this.good.set(false); this.view.set(v); setTimeout(() => (this.box().nativeElement.querySelector<HTMLElement>('form input') ?? document.getElementById('acc-t'))?.focus()); }
  private fail(e: unknown) {
    const key: UiKey = e instanceof MemberError ? e.key : 'accNetwork';
    if (key === 'accSession') { this.store.refresh(); this.go('signin'); }
    this.good.set(false);
    this.message.set(this.lang.ui(key));
  }
  private say(key: UiKey) { this.good.set(true); this.message.set(this.lang.ui(key)); }
  private async run(fn: (m: MemberBackend) => Promise<void>) {
    if (this.busy() || !this.member) return;
    this.busy.set(true); this.message.set('');
    try { await fn(this.member); } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }
  private async home() { this.account.set((await this.member?.account()) ?? null); this.store.refresh(); this.choice.set(null); this.go('home'); }

  protected submit(e: Event, part?: 'email' | 'password') {
    e.preventDefault();
    const form = e.target as HTMLFormElement, data = new FormData(form), get = (k: string) => String(data.get(k) ?? '');
    void this.run(async m => {
      if (part === 'password') { await m.changePassword(get('acc-fresh'), this.fromGoogle() ? undefined : get('acc-now')); form.reset(); return this.say('passwordChanged'); }
      if (part === 'email') { this.email.set(get('email').trim()); await m.requestEmail(this.email()); this.codeFor = 'email_change'; return this.go('code'); }
      switch (this.view()) {
        case 'signin': this.email.set(get('email').trim()); await m.signIn(this.email(), get('acc-pass')); return this.home();
        case 'signup': this.email.set(get('email').trim()); await m.signUp(this.email(), get('acc-fresh')); this.codeFor = 'signup'; return this.go('code');
        case 'forgot': this.email.set(get('email').trim()); await m.requestReset(this.email()); this.codeFor = 'recovery'; return this.go('code');
        case 'code': await m.verify(this.codeFor, this.email(), get('code')); if (this.codeFor === 'recovery') return this.go('new'); await this.home(); if (this.codeFor === 'email_change') this.say('emailChanged'); return;
        default: await m.changePassword(get('acc-fresh')); await this.home(); return this.say('passwordChanged');
      }
    });
  }
  protected withGoogle() { void this.run(async m => { if (await m.signInWithGoogle()) await this.home(); }); }
  protected leave() { void this.run(async m => { await m.signOut(); this.account.set(null); this.store.refresh(); this.go('signin'); }); }
  protected toForm() { this.box().nativeElement.close(); this.scroll.to('inscription'); }

  protected showHistory(p: Person) { this.opened.set(p); this.past().nativeElement.showModal(); }

  protected chosen(p: Person): string { const c = this.choice(); return c?.person === p.id ? c.plan : (this.plans().find(x => x.id === p.periods[0].planId) ?? this.plans()[0]).id; }
  protected due(p: Person): string { return formatPrice(this.plans().find(x => x.id === this.chosen(p))?.price ?? 0, this.lang.lang()); }
  protected pay(p: Person) {
    void this.run(async m => {
      const price = this.due(p), r = await m.choose(p.id, this.chosen(p));
      if (r.kind === 'stripe') return location.assign(r.url);
      if (r.kind === 'later') { await this.home(); return this.say('payLater'); }
      this.paying.set({ person: p.id, price }); this.go('pay');
    });
  }
  protected payTrial() { void this.run(async m => { const p = this.paying(); if (!p) return; await m.payTrial(p.person); await this.home(); this.say('payDone'); }); }

  /** Le nom dans la langue du site si le forfait existe encore, sinon celui gardé avec le paiement. */
  protected planName(p: Period): string { const plan = this.plans().find(x => x.id === p.planId); return plan && plan.name.fr === p.planName ? this.lang.pick(plan.name) : p.planName; }
  protected day(iso: string): string { return new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString(this.lang.lang() === 'fr' ? 'fr-CA' : 'en-CA', { day: 'numeric', month: 'long', year: 'numeric' }); }
}
