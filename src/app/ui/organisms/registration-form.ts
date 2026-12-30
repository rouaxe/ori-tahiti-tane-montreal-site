import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { type Answer, LIMITS, QUESTIONS, type Registration, isBirthDate, isEmail, isName, isPhone, isSigningDate, needsInjuryDetails } from '@shared/registration';
import { AccountStore } from '../../core/account.store';
import { Backend, RegisterError, type RegisterResult } from '../../core/backend/backend';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';
import type { UiKey } from '../../core/i18n/ui-strings';
import { RegistrationDraft } from '../../core/registration-draft';
import { ScrollService } from '../../core/scroll.service';
import { EditableText } from '../atoms/editable-text';
import { Icon } from '../atoms/icon';
import { CheckField } from '../molecules/check-field';
import { type Choice, ChoiceQuestion } from '../molecules/choice-question';
import { DateField, toIso } from '../molecules/date-field';
import { TextField } from '../molecules/text-field';

const STEPS: UiKey[] = ['stepYou', 'stepHealth', 'stepInjuries', 'stepPractice', 'stepConfirm'];
type Errors = Partial<Record<string, UiKey>>;

/** Inscription et questionnaire de santé en cinq étapes. Tout est obligatoire, sauf les précisions facultatives. */
@Component({
  selector: 'app-registration-form',
  imports: [CheckField, ChoiceQuestion, DateField, EditableText, Icon, TextField],
  template: `
    @if (sent(); as s) {
      <div class="done" tabindex="-1" role="status">
        <h3>{{ lang.ui('sentTitle') }}</h3>
        <p>{{ s === 'demo' ? lang.ui('sentDemo') : lang.ui(s === 'mailed' ? 'sentMail' : 'sentNoMail', { email: sentTo() }) }}</p>
        <button type="button" class="btn" (click)="account.open.set(true)">{{ lang.ui(account.signedIn() ? 'myAccount' : 'createAccount') }}</button>
        <button type="button" class="btn line" (click)="reset()">{{ lang.ui('again') }}</button>
      </div>
    } @else {
      <ol class="steps" [attr.aria-label]="lang.ui('steps')">@for (s of steps; track s) { <li [class.ok]="$index < at()" [attr.aria-current]="$index === at() ? 'step' : null"><span>{{ lang.ui(s) }}</span></li> }</ol>
      <form novalidate (submit)="submit($event)">
        <fieldset class="form-step" [hidden]="at() !== 0">
          <legend tabindex="-1">{{ lang.ui('legend1') }}</legend>
          <div class="fields">
            <app-text-field name="name" [max]="limits.name" [label]="lang.ui('name')" autocomplete="name" [(value)]="name" (valueChange)="recheck('name')" [error]="errors()['name']" />
            <app-date-field name="birthDate" [label]="lang.ui('birth')" autocomplete="bday" [startYear]="2000" [(value)]="birthDate" (valueChange)="recheck('birthDate')" [error]="errors()['birthDate']" />
            <app-text-field name="phone" type="tel" [label]="lang.ui('phone')" autocomplete="tel" [max]="limits.phone" [(value)]="phone" (valueChange)="recheck('phone')" [error]="errors()['phone']" />
            <app-text-field name="email" type="email" [label]="lang.ui('email')" autocomplete="email" [max]="limits.email" [(value)]="email" (valueChange)="recheck('email')" [error]="errors()['email']" />
          </div>
          <app-choice class="plan" name="planId" [choices]="plans()" [value]="draft.planId()" (valueChange)="draft.planId.set($event); recheck('planId')" [error]="errors()['planId']"><strong>{{ lang.ui('plan') }}</strong></app-choice>
        </fieldset>
        @for (s of healthSteps; track s.at) {
          <fieldset class="form-step" [hidden]="at() !== s.at">
            <legend tabindex="-1">{{ lang.ui(s.legend) }}</legend>
            @for (q of s.questions; track q.id) {
              @if (q.id === 'q11') { <h3 class="sub">{{ lang.ui('legend4b') }}</h3> }
              <app-choice [name]="q.id" [choices]="q.limited ? yesNoLimited() : yesNo()" [value]="answers()[q.id] ?? ''" (valueChange)="answer(q.id, $event)" [error]="errors()[q.id]"><span [appText]="'inscription.' + q.id"></span></app-choice>
            }
            @if (s.at === 2) { <app-text-field class="more" name="injuryDetails" [area]="true" [max]="limits.details" [label]="lang.ui('injuryDetails')" [(value)]="injuryDetails" (valueChange)="recheck('injuryDetails')" [error]="errors()['injuryDetails']" /> }
            @if (s.at === 3) { <app-text-field class="more" name="otherDetails" [area]="true" [max]="limits.details" [label]="lang.ui('otherDetails')" [(value)]="otherDetails" /> }
          </fieldset>
        }
        <fieldset class="form-step" [hidden]="at() !== 4">
          <legend tabindex="-1">{{ lang.ui('legend5') }}</legend>
          <div class="confirm">
            <app-check name="accurate" [(value)]="accurate" (valueChange)="recheck('accurate')" [error]="errors()['accurate']"><span appText="inscription.accurate"></span></app-check>
            <app-check name="terms" [(value)]="terms" (valueChange)="recheck('terms')" [error]="errors()['terms']"><span appText="inscription.terms"></span></app-check>
            <app-check name="consent" [(value)]="consent" (valueChange)="recheck('consent')" [error]="errors()['consent']"><span appText="inscription.consent"></span></app-check>
            <div class="fields">
              <app-text-field name="signature" [max]="limits.signature" [label]="lang.ui('signature')" [(value)]="signature" (valueChange)="recheck('signature')" [error]="errors()['signature']" />
              <app-date-field name="signedOn" [label]="lang.ui('date')" [(value)]="signedOn" (valueChange)="recheck('signedOn')" [error]="errors()['signedOn']" />
            </div>
          </div>
        </fieldset>
        <label class="sr" aria-hidden="true">Ne pas remplir<input name="website" tabindex="-1" autocomplete="off" [value]="website()" (input)="website.set($any($event.target).value)"></label>
        <div class="buttons">
          @if (at() > 0) { <button type="button" class="btn line" (click)="show(at() - 1)">{{ lang.ui('back') }}</button> }
          <button type="submit" class="btn" [disabled]="busy() || !live()">{{ lang.ui(busy() ? 'sending' : at() === 4 ? 'send' : 'next') }}<app-icon name="arrow" /></button>
        </div>
        <p class="status" role="status">{{ message() }}</p>
      </form>
    }
  `,
  styles: `
    :host { display: block; max-width: 1000px; }
    .steps { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; margin-bottom: 36px; }
    .steps li { border-top: 5px solid var(--line); padding-top: 10px; font-weight: 500; transition: border-color 300ms ease; }
    .steps :is(.ok, [aria-current]) { border-color: var(--red); }
    .steps [aria-current] { font-weight: 800; }
    .steps .ok::after { content: ' ✓' / ''; }
    fieldset { animation: enter 380ms var(--out); }
    legend { width: 100%; padding: 0 0 20px; font: 400 clamp(24px, 2.6vw, 34px)/1.24 var(--display); }
    legend:focus { outline: none; }
    .fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(340px, 100%), 1fr)); gap: 18px 24px; }
    .plan { margin-top: 30px; border-bottom: 1px solid var(--line); }
    .sub { padding: 28px 0 16px; font-size: clamp(24px, 2.6vw, 34px); }
    .more { padding-top: 14px; }
    .confirm { display: grid; gap: 22px; }
    .buttons { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 32px; }
    .status { margin-top: 18px; color: var(--error); font-weight: 700; font-size: 19px; }
    .status:empty { display: none; }
    .done { display: grid; gap: 16px; justify-items: start; padding: clamp(24px, 4vw, 48px); background: var(--card); border: 3px solid var(--leaf); animation: rise 420ms var(--out); }
    .done:focus { outline: none; }
    .done h3 { font-size: clamp(30px, 4vw, 52px); }
    @media (max-width: 700px) {
      .steps li { padding: 0; } .steps .ok::after { content: none; }
      .steps span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .buttons > * { flex: 1 1 140px; }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrationForm {
  protected readonly lang = inject(LangService);
  protected readonly account = inject(AccountStore);
  protected readonly draft = inject(RegistrationDraft);
  private readonly store = inject(ContentStore);
  private readonly backend = inject(Backend);
  private readonly scroll = inject(ScrollService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Avant la fin du chargement, le navigateur enverrait le formulaire lui-même et tout serait perdu. */
  protected readonly live = signal(false);
  protected readonly limits = LIMITS;
  protected readonly steps = STEPS;
  protected readonly healthSteps = [
    { at: 1, legend: 'legend2' as UiKey, questions: QUESTIONS.filter(q => q.section === 1) },
    { at: 2, legend: 'legend3' as UiKey, questions: QUESTIONS.filter(q => q.section === 2) },
    { at: 3, legend: 'legend4' as UiKey, questions: QUESTIONS.filter(q => q.section >= 3) },
  ];
  protected readonly plans = computed<Choice[]>(() => this.store.content().plans.map(p => ({ value: p.id, label: this.lang.pick(p.name) })));
  protected readonly yesNo = computed<Choice[]>(() => [{ value: 'oui', label: this.lang.ui('yes') }, { value: 'non', label: this.lang.ui('no') }]);
  protected readonly yesNoLimited = computed<Choice[]>(() => [...this.yesNo(), { value: 'limites', label: this.lang.ui('limited') }]);

  protected readonly name = signal('');
  protected readonly birthDate = signal('');
  protected readonly phone = signal('');
  protected readonly email = signal('');
  protected readonly answers = signal<Partial<Record<string, Answer>>>({});
  protected readonly injuryDetails = signal('');
  protected readonly otherDetails = signal('');
  protected readonly accurate = signal(false);
  protected readonly terms = signal(false);
  protected readonly consent = signal(false);
  protected readonly signature = signal('');
  protected readonly signedOn = signal('');
  protected readonly website = signal('');
  private id = '';

  protected readonly at = signal(0);
  protected readonly errors = signal<Errors>({});
  protected readonly busy = signal(false);
  private readonly failure = signal<UiKey | null>(null);
  protected readonly sent = signal<RegisterResult | null>(null);
  protected readonly sentTo = signal('');

  protected readonly message = computed(() => {
    const f = this.failure(), n = Object.keys(this.errors()).length;
    if (f) return this.lang.ui(f);
    if (!n) return '';
    return this.lang.lang() === 'fr'
      ? `Il manque ${n} réponse${n > 1 ? 's, indiquées' : ', indiquée'} en rouge ci-dessus.`
      : `${n} answer${n > 1 ? 's are' : ' is'} missing, shown in red above.`;
  });

  constructor() { afterNextRender(() => this.live.set(true)); }

  /** Erreurs d'une étape, dans l'ordre où les champs apparaissent. */
  private check(step: number): Errors {
    const e: Errors = {};
    if (step === 0) {
      if (!isName(this.name().trim())) e['name'] = 'errRequired';
      if (!isBirthDate(this.birthDate())) e['birthDate'] = 'errDate';
      if (!isPhone(this.phone())) e['phone'] = 'errPhone';
      if (!isEmail(this.email().trim())) e['email'] = 'errEmail';
      if (!this.plans().some(p => p.value === this.draft.planId())) e['planId'] = 'errChoose';
    } else if (step < 4) {
      for (const q of this.healthSteps[step - 1].questions) if (!this.answers()[q.id]) e[q.id] = 'errChoose';
      if (step === 2 && needsInjuryDetails(this.answers()) && !this.injuryDetails().trim()) e['injuryDetails'] = 'errRequired';
    } else {
      if (!this.accurate()) e['accurate'] = 'errTick';
      if (!this.terms()) e['terms'] = 'errTick';
      if (!this.consent()) e['consent'] = 'errTick';
      if (this.signature().trim().length < 2) e['signature'] = 'errRequired';
      if (!isSigningDate(this.signedOn())) e['signedOn'] = 'errToday';
    }
    return e;
  }

  protected answer(id: string, value: string) {
    this.answers.update(a => ({ ...a, [id]: value as Answer }));
    this.recheck(id);
    if (this.errors()['injuryDetails'] && !needsInjuryDetails(this.answers())) this.recheck('injuryDetails');
  }

  /** Le rouge disparaît dès que la réponse est bonne. Rien ne rougit pendant une première saisie. */
  protected recheck(field: string) {
    if (!this.errors()[field] || this.check(this.at())[field]) return;
    this.errors.update(e => Object.fromEntries(Object.entries(e).filter(([k]) => k !== field)));
  }

  protected show(step: number) {
    this.at.set(step);
    this.errors.set({});
    this.failure.set(null);
    if (step === 4 && !this.signedOn()) this.signedOn.set(toIso(new Date()));
    setTimeout(() => {
      this.host.querySelector<HTMLElement>('fieldset:not([hidden]) legend')?.focus({ preventScroll: true });
      this.host.style.scrollMarginTop = '110px';
      this.scroll.toElement(this.host);
    });
  }

  protected async submit(e: Event) {
    e.preventDefault();
    if (this.busy()) return;
    this.failure.set(null);
    const errors = this.check(this.at()), first = Object.keys(errors)[0];
    this.errors.set(errors);
    if (first) return void setTimeout(() => this.reveal(first));
    if (this.at() < 4) return this.show(this.at() + 1);

    this.busy.set(true);
    // Le même identifiant sert à chaque nouvel essai : pas de double inscription
    this.id ||= crypto.randomUUID();
    const r: Registration = {
      id: this.id, lang: this.lang.lang(), planId: this.draft.planId(), name: this.name().trim(), birthDate: this.birthDate(), phone: this.phone().trim(), email: this.email().trim(),
      answers: this.answers() as Record<string, Answer>, injuryDetails: this.injuryDetails().trim(), otherDetails: this.otherDetails().trim(),
      accurate: this.accurate(), terms: this.terms(), consent: this.consent(), signature: this.signature().trim(), signedOn: this.signedOn(), website: this.website(),
    };
    try {
      const result = await this.backend.register(r);
      this.sentTo.set(r.email);
      this.clear();
      this.sent.set(result);
      setTimeout(() => { this.host.querySelector<HTMLElement>('.done')?.focus({ preventScroll: true }); this.scroll.toElement(this.host); });
    } catch (err) {
      const reason = err instanceof RegisterError ? err.reason : 'network';
      this.failure.set(reason === 'busy' ? 'errBusy' : reason === 'fields' ? 'errFields' : 'errNetwork');
    } finally {
      this.busy.set(false);
    }
  }

  private reveal(field: string) {
    const el = this.host.querySelector<HTMLElement>(`#${field}`);
    if (!el) return;
    el.focus({ preventScroll: true });
    const y = el.getBoundingClientRect().top;
    if (y < 140 || y > innerHeight - 160) scrollBy({ top: y - 200, behavior: this.scroll.still ? 'auto' : 'smooth' });
  }

  /** Les réponses de santé ne restent pas à l'écran après l'envoi. */
  private clear() {
    for (const s of [this.name, this.birthDate, this.phone, this.email, this.injuryDetails, this.otherDetails, this.signature, this.signedOn]) s.set('');
    for (const s of [this.accurate, this.terms, this.consent]) s.set(false);
    this.answers.set({});
    this.draft.planId.set('');
    this.id = '';
    this.at.set(0);
    this.errors.set({});
  }
  protected reset() { this.sent.set(null); this.show(0); }
}
