import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, output, signal, viewChild } from '@angular/core';
import { formatPrice } from '@shared/registration';
import { TableModule } from 'primeng/table';
import type { RegistrationRow, Status } from '../core/backend/backend';
import { EditorStore } from './editor.store';
import { sheetText } from './sheet-text';

type Row = RegistrationRow & { toRead: boolean };
/** Une réponse que l'instructeur doit lire avant le premier cours. */
const flagged = (r: RegistrationRow) => !!r.otherDetails || r.answers.some(a => (a.id === 'q10' ? a.answer !== 'oui' : a.id !== 'q8' && a.id !== 'q9' && a.answer === 'oui'));

/** Inscriptions et questionnaires de santé, dans la grille de PrimeNG. */
@Component({
  selector: 'app-registrations',
  imports: [DatePipe, TableModule],
  template: `
    <dialog #box aria-labelledby="reg-t" (close)="closed.emit()">
      <div class="top"><h2 id="reg-t">Inscriptions</h2><button type="button" class="k" (click)="box.close()">Fermer</button></div>
      <p class="warn" role="status">{{ message() }}</p>
      @if (rows(); as all) {
        <div class="row"><label class="find">Chercher un nom, un courriel ou un forfait<input class="input" type="search" [value]="query()" (input)="query.set($any($event.target).value)"></label><button type="button" class="k" [disabled]="!found().length" (click)="copy()">Copier pour Google Sheets</button></div>
        <div role="status">@if (copied(); as c) { <p class="done">{{ c.ok ? 'Liste copiée, sans les réponses de santé.' : 'La copie automatique est bloquée ici. Copiez le texte ci-dessous.' }} <a href="https://sheets.new" target="_blank" rel="noopener">Ouvrir une feuille Google</a>, cliquez sur la première case, puis collez.</p> }</div>
        @if (copied(); as c) { @if (!c.ok) { <textarea class="input" readonly rows="5" aria-label="Liste à copier" (focus)="$any($event.target).select()">{{ c.text }}</textarea> } }
        <p-table [value]="found()" dataKey="id" [paginator]="found().length > 10" [rows]="10" sortField="createdAt" [sortOrder]="-1" [scrollable]="true">
          <ng-template #header><tr>
            <th scope="col"><span class="sr">Détails</span></th><th scope="col" pSortableColumn="createdAt">Reçue <p-sortIcon field="createdAt" /></th><th scope="col" pSortableColumn="name">Nom <p-sortIcon field="name" /></th>
            <th scope="col" pSortableColumn="planName">Forfait <p-sortIcon field="planName" /></th><th scope="col">Santé</th><th scope="col">Courriel de confirmation</th><th scope="col" pSortableColumn="status">État <p-sortIcon field="status" /></th>
          </tr></ng-template>
          <ng-template #body let-r let-open="expanded"><tr>
            <td><button type="button" class="k" [pRowToggler]="r" [attr.aria-expanded]="open" [attr.aria-label]="(open ? 'Fermer la fiche de ' : 'Ouvrir la fiche de ') + r.name">{{ open ? 'Fermer' : 'Ouvrir' }}</button></td>
            <td>{{ r.createdAt | date: 'yyyy-MM-dd HH:mm' }}</td><td><b>{{ r.name }}</b></td><td>{{ r.planName }}</td>
            <td><span class="tag" [class.hot]="r.toRead">{{ r.toRead ? 'À lire' : 'Rien à signaler' }}</span></td>
            <td>{{ r.mailStatus === 'envoye' ? 'Envoyé' : r.mailStatus === 'echec' ? 'Non envoyé' : 'Pas d’envoi' }}</td>
            <td><select class="input" [attr.aria-label]="'État de l’inscription de ' + r.name" [value]="r.status" (change)="status(r, $any($event.target).value)">@for (s of states; track s.value) { <option [value]="s.value" [selected]="s.value === r.status">{{ s.name }}</option> }</select></td>
          </tr></ng-template>
          <ng-template #expandedrow let-r><tr><td colspan="7"><div class="sheet">
            <dl><div><dt>Téléphone d’urgence</dt><dd>{{ r.phone }}</dd></div><div><dt>Courriel</dt><dd>{{ r.email }}</dd></div><div><dt>Langue</dt><dd>{{ r.lang === 'en' ? 'Anglais' : 'Français' }}</dd></div><div><dt>Naissance</dt><dd>{{ r.birthDate }}</dd></div><div><dt>Prix au moment de l’inscription</dt><dd>{{ price(r.planPrice, 'fr') }}</dd></div><div><dt>Signature</dt><dd>{{ r.signature }}, {{ r.signedOn }}</dd></div></dl>
            <ul>@for (a of r.answers; track a.id) { <li><span>{{ a.question }}</span><b>{{ a.answer === 'limites' ? 'Avec limitations' : a.answer === 'oui' ? 'Oui' : 'Non' }}</b></li> }</ul>
            @if (r.injuryDetails) { <p><b>Blessures :</b> {{ r.injuryDetails }}</p> } @if (r.otherDetails) { <p><b>Précisions :</b> {{ r.otherDetails }}</p> } @if (r.termsText) { <p><b>Conditions acceptées :</b> {{ r.termsText }}</p> }
            <div class="row">
              @if (confirming() === r.id) { <span>Supprimer pour toujours la fiche de {{ r.name }} ?</span><button type="button" class="k danger" (click)="remove(r)">Oui, supprimer</button><button type="button" class="k" (click)="confirming.set('')">Annuler</button> }
              @else { <button type="button" class="k danger" (click)="confirming.set(r.id)">Supprimer cette fiche</button> }
            </div>
          </div></td></tr></ng-template>
          <ng-template #emptymessage><tr><td colspan="7">{{ all.length ? 'Aucune inscription ne correspond.' : 'Aucune inscription pour l’instant.' }}</td></tr></ng-template>
        </p-table>
      } @else if (!message()) { <p>Chargement…</p> }
    </dialog>
  `,
  styleUrl: './panel.css',
  styles: `
    dialog { width: min(1200px, 96vw); height: min(860px, 92dvh); max-width: none; max-height: none; padding: 20px clamp(14px, 2vw, 28px); border: 3px solid var(--ink); background: var(--card); color: var(--ink); font: 400 16px/1.45 var(--body); overflow: auto; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; }
    h2 { font-size: 34px; text-transform: none; }
    .find { display: grid; gap: 6px; font-weight: 700; flex: 1 1 320px; margin-bottom: 14px; }
    .done { margin-bottom: 14px; font-weight: 700; } textarea { width: 100%; margin-bottom: 14px; }
    select.input { width: auto; font-size: 16px; }
    .tag { font-weight: 700; white-space: nowrap; }
    .tag.hot { padding: 4px 10px; background: var(--error); color: #fff; }
    .sheet { display: grid; gap: 14px; padding: 6px 0 14px; }
    dl { display: flex; flex-wrap: wrap; gap: 10px 32px; } dt { font-size: 14px; } dd { font-weight: 700; }
    .sheet ul { max-width: 900px; } .sheet li { display: flex; justify-content: space-between; gap: 20px; padding: 8px 0; border-top: 1px solid var(--sand); }
    .sheet p { overflow-wrap: anywhere; white-space: pre-line; }
    dialog, dialog * { user-select: text; -webkit-user-select: text; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrationsTable {
  private readonly editor = inject(EditorStore);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  protected readonly price = formatPrice;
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
    try { this.rows.set(((await this.editor.admin()?.registrations()) ?? []).map(r => ({ ...r, toRead: flagged(r) }))); } catch (e) { this.message.set(this.editor.report(e, 'Les inscriptions n’ont pas pu être chargées.')); }
  }
  /** La liste affichée, sans la santé ni la date de naissance : ces réponses restent sur le serveur protégé. */
  protected async copy() {
    const text = sheetText([
      ['Reçue', 'Nom', 'Courriel', 'Téléphone d’urgence', 'Forfait', 'Prix', 'Langue', 'État'],
      ...this.found().map(r => [new Date(r.createdAt).toLocaleString('sv-SE'), r.name, r.email, r.phone, r.planName, formatPrice(r.planPrice, 'fr'), r.lang === 'en' ? 'Anglais' : 'Français', this.states.find(s => s.value === r.status)?.name ?? '']),
    ]);
    this.copied.set(null);
    this.copied.set({ ok: await navigator.clipboard.writeText(text).then(() => true, () => false), text });
  }
  protected async status(r: Row, status: Status) {
    this.message.set('');
    try { await this.editor.admin()?.setStatus(r.id, status); this.rows.update(l => l && l.map(x => (x.id === r.id ? { ...x, status } : x))); } catch (e) { this.message.set(this.editor.report(e, 'Le changement n’a pas été enregistré.')); void this.load(); }
  }
  protected async remove(r: Row) {
    this.message.set('');
    try { await this.editor.admin()?.deleteRegistration(r.id); this.rows.update(l => l && l.filter(x => x.id !== r.id)); } catch (e) { this.message.set(this.editor.report(e, 'La fiche n’a pas été supprimée.')); }
  }
}
