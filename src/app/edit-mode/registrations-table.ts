import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, output, signal, viewChild } from '@angular/core';
import { type Period, periodState, today } from '@shared/periods';
import { formatPrice } from '@shared/registration';
import { TableModule } from 'primeng/table';
import type { AdminBackend, RegistrationRow, Status } from '../core/backend/backend';
import { EditorStore } from './editor.store';
import { STATES, leftText, running } from './payments';
import { sheetText } from './sheet-text';

interface Field { part: 'Coordonnées' | 'Santé' | 'Accord'; question: string; answer: string; toRead?: boolean }
interface History { plan: string; price: string; start: string; end: string; paid: string; left: string; dates: string; state: string }
/** « plan » : forfait actuel, « before » : celui d'avant s'il était différent. */
type Row = RegistrationRow & { fields: Field[]; toRead: boolean; plan: string; before: string; pay: string; ok: boolean; left: number; leftText: string; here: boolean; history: History[] };
const ANSWERS = { oui: 'Oui', non: 'Non', limites: 'Avec limitations' };

const toHistory = (p: Period): History => ({ plan: p.planName, price: formatPrice(p.price, 'fr'), start: p.startsOn, end: p.endsOn ?? 'Sans date', paid: p.paidAt ? `${today(new Date(p.paidAt))}, ${p.paidBy === 'stripe' ? 'en ligne' : 'noté par l’équipe'}` : 'Non payé', left: leftText(p), dates: p.attended.join(', ') || 'Aucune', state: STATES[periodState(p)] });

/** Chaque réponse du formulaire, dans l'ordre où la personne l'a remplie. « toRead » : à lire avant le premier cours. */
function toRow(r: RegistrationRow): Row {
  const health: Field[] = r.answers.map(a => ({ part: 'Santé', question: a.question, answer: ANSWERS[a.answer], toRead: a.id === 'q10' ? a.answer !== 'oui' : a.id !== 'q8' && a.id !== 'q9' && a.answer === 'oui' }));
  if (r.injuryDetails) health.push({ part: 'Santé', question: 'Précisions sur les blessures', answer: r.injuryDetails, toRead: true });
  if (r.otherDetails) health.push({ part: 'Santé', question: 'Autres précisions', answer: r.otherDetails, toRead: true });
  const fields: Field[] = [
    { part: 'Coordonnées', question: 'Nom et prénom', answer: r.name },
    { part: 'Coordonnées', question: 'Date de naissance', answer: r.birthDate },
    { part: 'Coordonnées', question: 'Téléphone d’urgence', answer: r.phone },
    { part: 'Coordonnées', question: 'Courriel', answer: r.email },
    { part: 'Coordonnées', question: 'Langue', answer: r.lang === 'en' ? 'Anglais' : 'Français' },
    { part: 'Coordonnées', question: 'Forfait à l’inscription', answer: `${r.planName}, ${formatPrice(r.planPrice, 'fr')}` },
    ...health,
    ...(r.termsText ? [{ part: 'Accord' as const, question: 'Conditions acceptées', answer: r.termsText }] : []),
    { part: 'Accord', question: 'Signature', answer: `${r.signature}, ${r.signedOn}` },
  ];
  const now = r.periods[0], here = r.periods.some(p => p.attended.includes(today()));
  return {
    ...r, fields, toRead: health.some(f => f.toRead), plan: now.planName, before: r.periods.find(p => p.planId !== now.planId)?.planName ?? '',
    pay: STATES[periodState(now)], ok: running(now), left: now.sessions - now.attended.length, leftText: leftText(now), here, history: r.periods.map(toHistory),
  };
}

/** Inscriptions et questionnaires de santé, dans la grille de PrimeNG. */
@Component({
  selector: 'app-registrations',
  imports: [DatePipe, TableModule],
  template: `
    <dialog #box aria-labelledby="reg-t" (close)="closed.emit()">
      <div class="top"><h2 id="reg-t">Inscriptions</h2><button type="button" class="k" (click)="box.close()">Fermer</button></div>
      <p class="warn" role="status">{{ message() }}</p>
      @if (rows(); as all) {
        <div class="tools"><label class="find">Chercher un nom, un courriel ou un forfait<input class="input" type="search" [value]="query()" (input)="query.set($any($event.target).value)"></label><label class="find short">Paiement<select class="input" (change)="filter.set($any($event.target).value)"><option value="">Tous</option>@for (p of pays; track p) { <option [value]="p">{{ p }}</option> }</select></label><button type="button" class="k" [disabled]="!found().length" (click)="copy()">Copier pour Google Sheets</button></div>
        <div role="status">@if (copied(); as c) { <p class="done">{{ c.ok ? 'Liste copiée, sans les réponses de santé.' : 'La copie automatique est bloquée ici. Copiez le texte ci-dessous.' }} <a href="https://sheets.new" target="_blank" rel="noopener">Ouvrir une feuille Google</a>, cliquez sur la première case, puis collez.</p> }</div>
        @if (copied(); as c) { @if (!c.ok) { <textarea class="input" readonly rows="5" aria-label="Liste à copier" (focus)="$any($event.target).select()">{{ c.text }}</textarea> } }
        <p-table class="list" scrollHeight="flex" [value]="found()" dataKey="id" [paginator]="found().length > 10" [rows]="10" sortField="createdAt" [sortOrder]="-1" [scrollable]="true">
          <ng-template #header><tr>
            <th scope="col"><span class="sr">Détails</span></th><th scope="col" pSortableColumn="createdAt">Reçue <p-sortIcon field="createdAt" /></th><th scope="col" pSortableColumn="name">Nom <p-sortIcon field="name" /></th>
            <th scope="col" pSortableColumn="plan">Forfait <p-sortIcon field="plan" /></th><th scope="col" pSortableColumn="toRead">Santé <p-sortIcon field="toRead" /></th><th scope="col" pSortableColumn="pay">Paiement <p-sortIcon field="pay" /></th><th scope="col" pSortableColumn="left">Séances restantes <p-sortIcon field="left" /></th><th scope="col" pSortableColumn="mailStatus">Confirmation <p-sortIcon field="mailStatus" /></th><th scope="col" pSortableColumn="status">État <p-sortIcon field="status" /></th>
          </tr></ng-template>
          <ng-template #body let-r let-open="expanded"><tr>
            <td><button type="button" class="k" [pRowToggler]="r" [attr.aria-expanded]="open" [attr.aria-label]="(open ? 'Fermer la fiche de ' : 'Ouvrir la fiche de ') + r.name">{{ open ? 'Fermer' : 'Ouvrir' }}</button></td>
            <td class="when">{{ r.createdAt | date: 'yyyy-MM-dd' }}<small>{{ r.createdAt | date: 'HH:mm' }}</small></td><td><b>{{ r.name }}</b></td><td>{{ r.plan }}@if (r.before) { <small>Avant : {{ r.before }}</small> }</td>
            <td><span class="tag" [class.hot]="r.toRead">{{ r.toRead ? 'À lire' : 'Rien à signaler' }}</span></td>
            <td><label class="paid" [class.no]="!r.ok"><input type="checkbox" [attr.aria-label]="'Paiement reçu de ' + r.name" [checked]="r.ok" (change)="setPaid(r, $any($event.target).checked)">{{ r.pay }}</label></td>
            <td><div class="seances">{{ r.leftText }} <button type="button" class="k" [attr.aria-pressed]="r.here" [attr.aria-label]="r.name + ' est présent au cours d’aujourd’hui'" (click)="setPresent(r, !r.here)">Présent</button></div></td>
            <td>{{ r.mailStatus === 'envoye' ? 'Envoyé' : r.mailStatus === 'echec' ? 'Non envoyé' : 'Pas d’envoi' }}</td>
            <td><select class="input" [attr.aria-label]="'État de l’inscription de ' + r.name" [value]="r.status" (change)="setStatus(r, $any($event.target).value)">@for (s of states; track s.value) { <option [value]="s.value" [selected]="s.value === r.status">{{ s.name }}</option> }</select></td>
          </tr></ng-template>
          <ng-template #expandedrow let-r><tr><td colspan="9"><div class="sheet">
            <p-table [value]="r.history" [tableStyle]="{ 'table-layout': 'auto' }">
              <ng-template #caption>Forfaits et séances de {{ r.name }}</ng-template>
              <ng-template #header><tr><th scope="col">Forfait</th><th scope="col">Prix</th><th scope="col">Début</th><th scope="col">Fin</th><th scope="col">Payé le</th><th scope="col">Séances restantes</th><th scope="col">Présences</th><th scope="col">État</th></tr></ng-template>
              <ng-template #body let-h><tr><td><b>{{ h.plan }}</b></td><td>{{ h.price }}</td><td>{{ h.start }}</td><td>{{ h.end }}</td><td>{{ h.paid }}</td><td>{{ h.left }}</td><td>{{ h.dates }}</td><td>{{ h.state }}</td></tr></ng-template>
            </p-table>
            <p-table [value]="r.fields" [tableStyle]="{ 'table-layout': 'auto' }">
              <ng-template #caption>Réponses de {{ r.name }}</ng-template>
              <ng-template #header><tr><th scope="col" pSortableColumn="part">Partie <p-sortIcon field="part" /></th><th scope="col" pSortableColumn="question">Question <p-sortIcon field="question" /></th><th scope="col" pSortableColumn="answer">Réponse <p-sortIcon field="answer" /></th></tr></ng-template>
              <ng-template #body let-f><tr><td>{{ f.part }}</td><td>{{ f.question }}</td><td class="answer"><span [class.tag]="f.toRead" [class.hot]="f.toRead">{{ f.answer }}</span></td></tr></ng-template>
            </p-table>
            <div class="row">
              @if (confirming() === r.id) { <span>Supprimer pour toujours la fiche de {{ r.name }} ?</span><button type="button" class="k danger" (click)="remove(r)">Oui, supprimer</button><button type="button" class="k" (click)="confirming.set('')">Annuler</button> }
              @else { <button type="button" class="k danger" (click)="confirming.set(r.id)">Supprimer cette fiche</button> }
            </div>
          </div></td></tr></ng-template>
          <ng-template #emptymessage><tr><td colspan="9">{{ all.length ? 'Aucune inscription ne correspond.' : 'Aucune inscription pour l’instant.' }}</td></tr></ng-template>
        </p-table>
      } @else if (!message()) { <p>Chargement…</p> }
    </dialog>
  `,
  styleUrls: ['./panel.css', './list-dialog.css'],
  styles: `
    /* La recherche et les titres restent en place : seule la liste défile. Sur un écran très bas, toute la fenêtre défile. */
    dialog[open] { display: flex; flex-direction: column; } dialog > * { flex: none; } dialog > .list { flex: 1 0 240px; height: 0; min-height: 240px; }
    .tools { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; margin-bottom: 18px; } .tools :is(.k, .input) { height: 48px; }
    .find { display: grid; gap: 6px; font-weight: 700; flex: 1 1 320px; }
    .done { margin-bottom: 14px; font-weight: 700; } textarea { width: 100%; margin-bottom: 14px; }
    .find.short { flex: 0 1 200px; } td select.input { width: auto; font-size: 16px; } small { display: block; font-size: 14px; }
    .when { white-space: nowrap; }
    .seances { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; font-weight: 700; white-space: nowrap; } .seances .k { padding: 6px 12px; min-height: 44px; }
    .sheet { display: grid; gap: 14px; padding: 6px 0 14px; }
    .answer { font-weight: 700; overflow-wrap: anywhere; white-space: pre-line; } .answer .tag { display: inline-block; white-space: inherit; }
    .paid { display: inline-flex; gap: 10px; align-items: center; min-height: 44px; font-weight: 700; white-space: nowrap; cursor: pointer; } .paid.no { color: var(--error); }
    .paid input { width: 24px; height: 24px; accent-color: var(--leaf); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrationsTable {
  private readonly editor = inject(EditorStore);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly closed = output();
  protected readonly states: { value: Status; name: string }[] = [{ value: 'nouvelle', name: 'Nouvelle' }, { value: 'confirmee', name: 'Confirmée' }, { value: 'archivee', name: 'Archivée' }];
  protected readonly rows = signal<Row[] | null>(null);
  protected readonly query = signal('');
  protected readonly filter = signal('');
  protected readonly pays = Object.values(STATES);
  /** Un changement à la fois, dans l'ordre des clics. */
  private queue = Promise.resolve();
  protected readonly confirming = signal('');
  protected readonly message = signal('');
  protected readonly copied = signal<{ ok: boolean; text: string } | null>(null);
  protected readonly found = computed(() => {
    const flat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = flat(this.query().trim());
    return (this.rows() ?? []).filter(r => (!this.filter() || r.pay === this.filter()) && flat(`${r.name} ${r.email} ${r.plan}`).includes(q));
  });

  constructor() { afterNextRender(() => { this.box().nativeElement.showModal(); void this.load(); }); }
  private async load() {
    try { this.rows.set(((await this.editor.admin()?.registrations()) ?? []).map(toRow)); } catch (e) { this.message.set(this.editor.report(e, 'Les inscriptions n’ont pas pu être chargées.')); }
  }
  /** La liste affichée, sans la santé ni la date de naissance : ces réponses restent sur le serveur protégé. */
  protected async copy() {
    const text = sheetText([
      ['Reçue', 'Nom', 'Courriel', 'Téléphone d’urgence', 'Forfait', 'Prix', 'Paiement', 'Séances restantes', 'Langue', 'État'],
      ...this.found().map(r => [new Date(r.createdAt).toLocaleString('sv-SE'), r.name, r.email, r.phone, r.plan, formatPrice(r.periods[0].price, 'fr'), r.pay, String(r.left), r.lang === 'en' ? 'Anglais' : 'Français', this.states.find(s => s.value === r.status)?.name ?? '']),
    ]);
    this.copied.set(null);
    this.copied.set({ ok: await navigator.clipboard.writeText(text).then(() => true, () => false), text });
  }
  protected setPaid(r: Row, on: boolean) { return this.change(a => a.setPaid(r.id, on)); }
  protected setPresent(r: Row, on: boolean) { return this.change(a => a.setPresent(r.id, on)); }
  protected setStatus(r: Row, s: Status) { return this.change(a => a.setStatus(r.id, s)); }
  /** Le serveur calcule les périodes : on relit la liste après chaque changement, réussi ou non. */
  private change(fn: (a: AdminBackend) => Promise<void>) {
    this.queue = this.queue.then(async () => {
      const admin = this.editor.admin();
      if (!admin) return;
      this.message.set('');
      let failed = '';
      // La liste est vidée après un refus, pour que les cases reprennent leur vraie valeur
      try { await fn(admin); } catch (e) { failed = this.editor.report(e, 'Le changement n’a pas été enregistré.'); this.rows.set(null); }
      await this.load();
      if (failed) this.message.set(failed);
    });
    return this.queue;
  }
  protected async remove(r: Row) {
    this.message.set('');
    try { await this.editor.admin()?.deleteRegistration(r.id); this.rows.update(l => l && l.filter(x => x.id !== r.id)); } catch (e) { this.message.set(this.editor.report(e, 'La fiche n’a pas été supprimée.')); }
  }
}
