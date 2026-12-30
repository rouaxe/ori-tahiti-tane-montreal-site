import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, output, signal, viewChild } from '@angular/core';
import { Backend } from '../core/backend/backend';
import { type SectionId, readPatch } from '../core/content/content.model';
import { ContentStore } from '../core/content/content.store';
import { EditorStore, type Target } from './editor.store';
import { GalleryPanel } from './gallery-panel';
import { LoginDialog } from './login-dialog';
import { MailPanel } from './mail-panel';
import { NewsPanel } from './news-panel';
import { PasswordPanel } from './password-panel';
import { PaymentsDialog } from './payments-dialog';
import { due, lastSeen, payments } from './payments';
import { PhotoPanel } from './photo-panel';
import { PlanPanel } from './plan-panel';
import { RegistrationsTable } from './registrations-table';
import { SectionPanel } from './section-panel';
import { TextPanel } from './text-panel';

const SECTIONS: Record<SectionId, string> = { hero: 'Haut de page', esprit: 'L’esprit du guerrier', raatira: 'Ra‘atira', galerie: 'Galerie', nouvelles: 'Nouvelles', forfaits: 'Forfaits', conditions: 'Conditions', inscription: 'Inscription' };
const IDLE = 30 * 60_000;

/** Mode édition du site : connexion, zones cliquables, panneau et barre d'outils. Chargé seulement à la demande. */
@Component({
  selector: 'app-edit-mode',
  imports: [GalleryPanel, LoginDialog, MailPanel, NewsPanel, PasswordPanel, PaymentsDialog, PhotoPanel, PlanPanel, RegistrationsTable, SectionPanel, TextPanel],
  providers: [EditorStore],
  template: `
    @if (asking() && editor.admin(); as admin) { <app-login [admin]="admin" [reason]="reason()" (entered)="enter()" (cancelled)="cancelLogin()" /> }
    @if (inside()) {
      <div class="bar" role="toolbar" aria-label="Mode édition">
        <strong>Mode édition</strong>
        <span class="state" role="status">{{ editor.note() || (editor.dirty() ? 'Changements non enregistrés' : 'Cliquez sur un texte ou une photo') }}</span>
        <button type="button" [disabled]="!editor.canUndo()" (click)="editor.undo()">Annuler</button>
        <button type="button" (click)="list.set(true)">Inscriptions</button>
        <button type="button" (click)="money.set(true)">Paiements@if (alerts(); as a) { <b class="badge">{{ a }}</b> }</button>
        <button type="button" (click)="pick({ kind: 'mail', key: '' })">Courriels</button>
        <button type="button" (click)="pick({ kind: 'password', key: '' })">Mot de passe</button>
        <button type="button" class="main" [disabled]="!editor.dirty() || editor.busy()" (click)="editor.save()">{{ editor.busy() ? 'Envoi…' : 'Enregistrer' }}</button>
        <button type="button" (click)="quit()">Quitter</button>
      </div>
      @if (editor.target(); as t) {
        <aside class="panel" aria-labelledby="pan-t">
          <div class="top"><h2 id="pan-t" tabindex="-1">{{ title() }}</h2><button type="button" (click)="close()">Fermer</button></div>
          @switch (t.kind) {
            @case ('text') { <app-text-panel [key]="t.key" /> } @case ('photo') { <app-photo-panel [key]="t.key" /> } @case ('gallery') { <app-gallery-panel [key]="t.key" /> }
            @case ('plan') { <app-plan-panel [key]="t.key" /> } @case ('news') { <app-news-panel [key]="t.key" /> } @case ('section') { <app-section-panel [key]="t.key" /> } @case ('mail') { <app-mail-panel /> } @case ('password') { <app-password-panel /> }
          }
        </aside>
      }
      @if (list()) { <app-registrations (closed)="list.set(false); count()" /> }
      @if (money()) { <app-payments (closed)="money.set(false); count()" /> }
      <dialog #ask class="ask" aria-labelledby="ask-t">
        <h2 id="ask-t">Quitter le mode édition ?</h2><p>Vous avez des changements non enregistrés.</p>
        <div class="row"><button type="button" class="main" (click)="ask.close(); saveAndLeave()">Enregistrer et quitter</button><button type="button" (click)="ask.close(); editor.discard(); leave()">Quitter sans enregistrer</button><button type="button" (click)="ask.close()">Continuer</button></div>
      </dialog>
    }
  `,
  styles: `
    button { min-height: 46px; padding: 8px 16px; border: 2px solid var(--ink); background: var(--card); color: var(--ink); font: 700 16px/1.2 var(--body); cursor: pointer; transition: background-color 180ms ease, color 180ms ease, transform 160ms ease; }
    button:active { transform: scale(.97); }
    button.main { background: var(--leaf); border-color: var(--leaf); color: #fff; }
    button:disabled { opacity: .45; cursor: default; }
    :focus-visible { outline: 3px solid var(--red); outline-offset: 2px; }
    .bar { position: fixed; z-index: 60; inset: auto 0 0; display: flex; align-items: center; gap: 10px; padding: 10px clamp(12px, 3vw, 32px); background: var(--ink); color: var(--cream); font: 500 16px/1.3 var(--body); }
    .bar strong { font: 400 22px/1.3 var(--display); }
    .bar button:not(.main) { background: none; color: var(--cream); border-color: var(--cream); }
    .bar .main { border-color: var(--leaf-soft); }
    .bar :focus-visible { outline-color: var(--gold); }
    .badge { display: inline-block; margin-left: 8px; padding: 2px 8px; background: var(--error); color: #fff; font-size: 14px; white-space: nowrap; }
    .state { margin-right: auto; }
    .panel { position: fixed; z-index: 55; right: 0; top: 0; bottom: 68px; width: 400px; padding: 0 20px 28px; overflow-y: auto; overscroll-behavior: contain; background: var(--card); color: var(--ink); border-left: 3px solid var(--ink); font: 500 16px/1.45 var(--body); }
    .top { position: sticky; top: 0; z-index: 2; display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 18px; padding: 12px 0; background: var(--card); border-bottom: 3px solid var(--ink); }
    h2 { font-size: 26px; line-height: 1.3; text-transform: none; }
    h2:focus { outline: none; }
    .ask { width: min(480px, 92vw); padding: 28px; border: 3px solid var(--ink); background: var(--card); color: var(--ink); }
    .ask p { margin: 8px 0 18px; }
    .row { display: flex; flex-wrap: wrap; gap: 10px; }
    @media (hover: hover) { button:not(:disabled):hover, .bar button:not(:disabled):hover { background: var(--leaf-pale); color: var(--ink); } }
    @media (max-width: 899px) { .panel { left: 0; width: auto; top: auto; bottom: 112px; height: 48dvh; border-left: 0; border-top: 3px solid var(--ink); } .bar { flex-wrap: wrap; gap: 6px; padding: 8px 10px; } .bar strong { font-size: 18px; } .state { flex: 1 1 50%; font-size: 14px; } .bar button { flex: 1 1 28%; padding: 6px 4px; font-size: 14px; min-height: 44px; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditMode {
  protected readonly editor = inject(EditorStore);
  private readonly store = inject(ContentStore);
  private readonly backend = inject(Backend);
  private readonly root = document.documentElement;
  private readonly askBox = viewChild<ElementRef<HTMLDialogElement>>('ask');
  readonly left = output();
  protected readonly asking = signal(true);
  protected readonly inside = signal(false);
  protected readonly list = signal(false);
  protected readonly money = signal(false);
  /** « 1 nouveau, 2 à relancer », sur le bouton Paiements. */
  protected readonly alerts = signal('');
  protected readonly reason = signal('');
  private back: HTMLElement | null = null;
  private idle?: ReturnType<typeof setTimeout>;

  protected readonly title = computed(() => {
    const t = this.editor.target();
    if (!t) return '';
    if (t.kind === 'section') return SECTIONS[t.key as SectionId];
    if (t.kind === 'gallery') return t.key === '' ? 'Galerie' : `Galerie, photo ${Number(t.key) + 1}`;
    return { text: 'Texte', photo: 'Photo', plan: 'Forfait', news: 'Texte et image', mail: 'Courriels', password: 'Mot de passe' }[t.kind];
  });

  constructor() {
    void this.backend.admin().then(a => this.editor.admin.set(a), () => { this.left.emit(); });

    // Le contour suit la zone choisie, et la page fait de la place au panneau
    effect(() => {
      const t = this.editor.target();
      this.root.classList.toggle('panel-open', !!t);
      document.querySelectorAll('.picked').forEach(e => e.classList.remove('picked'));
      if (t) document.querySelector(`[data-edit="${CSS.escape(`${t.kind}:${t.key}`)}"]`)?.classList.add('picked');
    });
    effect(() => { if (this.editor.expired()) this.lock('Votre session est terminée. Reconnectez-vous : vos changements sont gardés.'); });

    const click = (e: MouseEvent) => this.click(e), key = (e: KeyboardEvent) => this.key(e), active = () => this.awake();
    const unload = (e: BeforeUnloadEvent) => { if (this.inside() && this.editor.dirty()) e.preventDefault(); };
    document.addEventListener('click', click, true);
    document.addEventListener('keydown', key);
    for (const n of ['pointerdown', 'keydown'] as const) document.addEventListener(n, active, { passive: true });
    addEventListener('beforeunload', unload);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('click', click, true);
      document.removeEventListener('keydown', key);
      for (const n of ['pointerdown', 'keydown'] as const) document.removeEventListener(n, active);
      removeEventListener('beforeunload', unload);
      clearTimeout(this.idle);
      this.undress();
    });
  }

  /* ---------- Entrer, attendre, sortir ---------- */
  protected async enter() {
    this.asking.set(false);
    if (!this.inside()) {
      // La page peut être ouverte depuis hier : on repart de ce qui est publié maintenant
      try { this.store.patch.set(readPatch(await this.editor.admin()?.loadContent())); }
      catch (e) { this.reason.set(this.editor.report(e, 'Le contenu du site n’a pas pu être chargé. Réessayez.')); this.asking.set(true); return; }
    }
    this.reason.set('');
    this.editor.expired.set(false);
    if (!this.inside()) { this.editor.start(); this.inside.set(true); void this.count(); }
    this.store.editing.set(true);
    this.root.classList.add('editing');
    this.awake();
    setTimeout(() => this.dress());
  }
  protected async count() {
    try {
      const rows = (await this.editor.admin()?.registrations()) ?? [], fresh = payments(rows, lastSeen()).filter(p => p.fresh).length, late = due(rows).length;
      this.alerts.set([fresh && `${fresh} ${fresh > 1 ? 'nouveaux' : 'nouveau'}`, late && `${late} à relancer`].filter(Boolean).join(', '));
    } catch { this.alerts.set(''); /* la fenêtre dira ce qui ne va pas */ }
  }
  protected cancelLogin() {
    // Une réinitialisation abandonnée en route ne laisse aucune session ouverte
    void this.editor.admin()?.signOut();
    if (!this.inside()) return this.left.emit();
    // Session finie et connexion refusée : on ne garde pas l'accès ouvert
    this.editor.discard();
    this.leave();
  }
  private awake() {
    clearTimeout(this.idle);
    if (this.inside() && !this.asking()) this.idle = setTimeout(() => { void this.editor.admin()?.signOut(); this.lock('Session fermée après 30 minutes sans activité. Vos changements sont gardés.'); }, IDLE);
  }
  private lock(reason: string) { this.list.set(false); this.money.set(false); this.editor.target.set(null); this.reason.set(reason); this.asking.set(true); }
  protected quit() { if (this.editor.dirty()) this.askBox()?.nativeElement.showModal(); else this.leave(); }
  protected async saveAndLeave() { if (await this.editor.save()) this.leave(); }
  protected leave() {
    void this.editor.admin()?.signOut();
    this.editor.target.set(null);
    this.inside.set(false);
    this.left.emit();
  }
  /** Ajoute un bouton « Section » dans chaque section, et rend les textes accessibles au clavier. */
  private dress() {
    document.querySelectorAll<HTMLElement>('[data-section]').forEach(s => {
      if (s.querySelector(':scope > .edit-chip')) return;
      const id = s.dataset['section'] as SectionId, b = document.createElement('button');
      b.type = 'button'; b.className = 'edit-chip'; b.textContent = `Section : ${SECTIONS[id]}`; b.dataset['chip'] = id;
      s.append(b);
    });
    document.querySelectorAll<HTMLElement>('span[data-edit]').forEach(e => { if (!e.closest('a, button, label')) { e.tabIndex = 0; e.dataset['tab'] = ''; } });
  }
  private undress() {
    this.store.editing.set(false);
    this.root.classList.remove('editing', 'panel-open');
    document.querySelectorAll('.edit-chip').forEach(e => e.remove());
    document.querySelectorAll('.picked').forEach(e => e.classList.remove('picked'));
    document.querySelectorAll<HTMLElement>('[data-tab]').forEach(e => { e.removeAttribute('tabindex'); delete e.dataset['tab']; });
  }

  /* ---------- Choisir une zone ---------- */
  protected pick(t: Target) { this.editor.target.set(t); setTimeout(() => document.getElementById('pan-t')?.focus({ preventScroll: true })); }
  protected close() { this.editor.target.set(null); this.back?.focus({ preventScroll: true }); }

  private click(e: MouseEvent) {
    const t = e.target as HTMLElement;
    if (!this.inside() || this.asking() || !t.closest?.('#accueil') || t.closest('app-lang-switch, summary, dialog')) return;
    // Pendant l'édition, un clic choisit une zone au lieu de suivre le lien
    e.preventDefault();
    e.stopImmediatePropagation();
    const chip = t.closest<HTMLElement>('.edit-chip');
    const zone = t.closest<HTMLElement>('[data-edit]') ?? t.closest('a, button, label, legend, h1, h2, h3, p')?.querySelector<HTMLElement>('[data-edit]');
    this.back = chip ?? zone?.closest<HTMLElement>('a, button, [tabindex]') ?? null;
    if (chip) return this.pick({ kind: 'section', key: chip.dataset['chip'] ?? '' });
    const [, kind, key] = /^(\w+):(.*)$/.exec(zone?.dataset['edit'] ?? '') ?? [];
    if (!kind || !zone) return;
    this.pick({ kind, key } as Target);
    // Sur téléphone, le panneau couvre le bas de l'écran : la zone remonte au-dessus
    if (innerWidth < 900 && zone.getBoundingClientRect().bottom > innerHeight * .38) setTimeout(() => scrollBy({ top: zone.getBoundingClientRect().top - 100 }));
  }
  private key(e: KeyboardEvent) {
    if (!this.inside() || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape' && this.editor.target()) this.close();
    const t = e.target as HTMLElement;
    if (e.key === 'Enter' && t.matches?.('#accueil [data-edit][tabindex]:not(button)')) { e.preventDefault(); t.click(); }
  }
}
