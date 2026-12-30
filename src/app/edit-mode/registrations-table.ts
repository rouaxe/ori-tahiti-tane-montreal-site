import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, output, signal, viewChild } from '@angular/core';
import { formatPrice } from '@shared/registration';
import { TableModule } from 'primeng/table';
import type { RegistrationChange, RegistrationRow, Status } from '../core/backend/backend';
import { EditorStore } from './editor.store';
import { sheetText } from './sheet-text';

interface Field { part: 'Coordonnées' | 'Santé' | 'Accord'; question: string; answer: string; toRead?: boolean }
type Row = RegistrationRow & { fields: Field[]; toRead: boolean };
const ANSWERS = { oui: 'Oui', non: 'Non', limites: 'Avec limitations' };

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
    { part: 'Coordonnées', question: 'Forfait', answer: `${r.planName}, ${formatPrice(r.planPrice, 'fr')}` },
    ...health,
    ...(r.termsText ? [{ part: 'Accord' as const, question: 'Conditions acceptées', answer: r.termsText }] : []),
    { part: 'Accord', question: 'Signature', answer: `${r.signature}, ${r.signedOn}` },
  ];
  return { ...r, fields, toRead: health.some(f => f.toRead) };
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
        <div class="tools"><label class="find">Chercher un nom, un courriel ou un forfait<input class="input" type="search" [value]="query()" (input)="query.set($any($event.target).value)"></label><button type="button" class="k" [disabled]="!found().length" (click)="copy()">Copier pour Google Sheets</button></div>
        <div role="status">@if (copied(); as c) { <p class="done">{{ c.ok ? 'Liste copiée, sans les réponses de santé.' : 'La copie automatique est bloquée ici. Copiez le texte ci-dessous.' }} <a href="https://sheets.new" target="_blank" rel="noopener">Ouvrir une feuille Google</a>, cliquez sur la première case, puis collez.</p> }</div>
        @if (copied(); as c) { @if (!c.ok) { <textarea class="input" readonly rows="5" aria-label="Liste à copier" (focus)="$any($event.target).select()">{{ c.text }}</textarea> } }
        <p-table class="list" scrollHeight="flex" [value]="found()" dataKey="id" [paginator]="found().length > 10" [rows]="10" sortField="createdAt" [sortOrder]="-1" [scrollable]="true">
          <ng-template #header><tr>
            <th scope="col"><span class="sr">Détails</span></th><th scope="col" pSortableColumn="createdAt">Reçue <p-sortIcon field="createdAt" /></th><th scope="col" pSortableColumn="name">Nom <p-sortIcon field="name" /></th>
            <th scope="col" pSortableColumn="planName">Forfait <p-sortIcon field="planName" /></th><th scope="col" pSortableColumn="toRead">Santé <p-sortIcon field="toRead" /></th><th scope="col" pSortableColumn="paid">Paiement <p-sortIcon field="paid" /></th><th scope="col" pSortableColumn="mailStatus">Confirmation <p-sortIcon field="mailStatus" /></th><th scope="col" pSortableColumn="status">État <p-sortIcon field="status" /></th>
          </tr></ng-template>
          <ng-template #body let-r let-open="expanded"><tr>
            <td><button type="button" class="k" [pRowToggler]="r" [attr.aria-expanded]="open" [attr.aria-label]="(open ? 'Fermer la fiche de ' : 'Ouvrir la fiche de ') + r.name">{{ open ? 'Fermer' : 'Ouvrir' }}</button></td>
            <td>{{ r.createdAt | date: 'yyyy-MM-dd HH:mm' }}</td><td><b>{{ r.name }}</b></td><td>{{ r.planName }}</td>
            <td><span class="tag" [class.hot]="r.toRead">{{ r.toRead ? 'À lire' : 'Rien à signaler' }}</span></td>
            <td><label class="paid" [class.no]="!r.paid"><input type="checkbox" [attr.aria-label]="'Paiement reçu de ' + r.name" [checked]="r.paid" (change)="change(r, { paid: $any($event.target).checked })">{{ r.paid ? 'Payé' : 'Non payé' }}</label></td>
            <td>{{ r.mailStatus === 'envoye' ? 'Envoyé' : r.mailStatus === 'echec' ? 'Non envoyé' : 'Pas d’envoi' }}</td>
            <td><select class="input" [attr.aria-label]="'État de l’inscription de ' + r.name" [value]="r.status" (change)="change(r, { status: $any($event.target).value })">@for (s of states; track s.value) { <option [value]="s.value" [selected]="s.value === r.status">{{ s.name }}</option> }</select></td>
          </tr></ng-template>
          <ng-template #expandedrow let-r><tr><td colspan="8"><div class="sheet">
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
          <ng-template #emptymessage><tr><td colspan="8">{{ all.length ? 'Aucune inscription ne correspond.' : 'Aucune inscription pour l’instant.' }}</td></tr></ng-template>
        </p-table>
      } @else if (!message()) { <p>Chargement…</p> }
    </dialog>
  `,
  styleUrl: './panel.css',
  styles: `
    dialog { width: min(1200px, 96vw); height: min(860px, 92dvh); max-width: none; max-height: none; padding: 20px clamp(14px, 2vw, 28px); border: 3px solid var(--ink); background: var(--card); color: var(--ink); font: 400 16px/1.45 var(--body); overflow: auto; }
    /* La recherche et les titres restent en place : seule la liste défile. Sur un écran très bas, toute la fenêtre défile. */
    dialog[open] { display: flex; flex-direction: column; } dialog > * { flex: none; } dialog > .list { flex: 1 0 240px; height: 0; min-height: 240px; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; }
    h2 { font-size: 34px; text-transform: none; }
    .tools { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; margin-bottom: 18px; } .tools :is(.k, .input) { height: 48px; }
    .find { display: grid; gap: 6px; font-weight: 700; flex: 1 1 320px; }
    .done { margin-bottom: 14px; font-weight: 700; } textarea { width: 100%; margin-bottom: 14px; }
    select.input { width: auto; font-size: 16px; }
    .tag { font-weight: 700; white-space: nowrap; }
    .tag.hot { padding: 4px 10px; background: var(--error); color: #fff; }
    .sheet { display: grid; gap: 14px; padding: 6px 0 14px; }
    .answer { font-weight: 700; overflow-wrap: anywhere; white-space: pre-line; } .answer .tag { display: inline-block; white-space: inherit; }
    .paid { display: inline-flex; gap: 10px; align-items: center; min-height: 44px; font-weight: 700; white-space: nowrap; cursor: pointer; } .paid.no { color: var(--error); }
    .paid input { width: 24px; height: 24px; accent-color: var(--leaf); }
    dialog, dialog * { user-select: text; -webkit-user-select: text; }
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
  protected readonly confirming = signal('');
  protected readonly message = signal('');
  protected readonly copied = signal<{ ok: boolean; text: string } | null>(null);
  protected readonly found = computed(() => {
    const flat = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = flat(this.query().trim());
    return (this.rows() ?? []).filter(r => flat(`${r.name} ${r.email} ${r.planName}`).includes(q));
  });

  constructor() { afterNextRender(() => { this.box().nativeElement.showModal(); void this.load(); }); }
  private async load() {
    try { this.rows.set(((await this.editor.admin()?.registrations()) ?? []).map(toRow)); } catch (e) { this.message.set(this.editor.report(e, 'Les inscriptions n’ont pas pu être chargées.')); }
  }
  /** La liste affichée, sans la santé ni la date de naissance : ces réponses restent sur le serveur protégé. */
  protected async copy() {
    const text = sheetText([
      ['Reçue', 'Nom', 'Courriel', 'Téléphone d’urgence', 'Forfait', 'Prix', 'Paiement', 'Langue', 'État'],
      ...this.found().map(r => [new Date(r.createdAt).toLocaleString('sv-SE'), r.name, r.email, r.phone, r.planName, formatPrice(r.planPrice, 'fr'), r.paid ? 'Payé' : 'Non payé', r.lang === 'en' ? 'Anglais' : 'Français', this.states.find(s => s.value === r.status)?.name ?? '']),
    ]);
    this.copied.set(null);
    this.copied.set({ ok: await navigator.clipboard.writeText(text).then(() => true, () => false), text });
  }
  protected async change(r: Row, change: RegistrationChange) {
    this.message.set('');
    try { await this.editor.admin()?.updateRegistration(r.id, change); this.rows.update(l => l && l.map(x => (x.id === r.id ? { ...x, ...change } : x))); } catch (e) { this.message.set(this.editor.report(e, 'Le changement n’a pas été enregistré.')); void this.load(); }
  }
  protected async remove(r: Row) {
    this.message.set('');
    try { await this.editor.admin()?.deleteRegistration(r.id); this.rows.update(l => l && l.filter(x => x.id !== r.id)); } catch (e) { this.message.set(this.editor.report(e, 'La fiche n’a pas été supprimée.')); }
  }
}
