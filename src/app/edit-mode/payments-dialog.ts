import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, output, signal, viewChild } from '@angular/core';
import { periodState } from '@shared/periods';
import { formatPrice } from '@shared/registration';
import { TableModule } from 'primeng/table';
import { Backend, type MemberRow, type RegistrationRow } from '../core/backend/backend';
import { EditorStore } from './editor.store';
import { STATES, due, lastSeen, leftText, markSeen, payments } from './payments';

/** Qui relancer, quels paiements sont arrivés, et quels comptes existent. */
@Component({
  selector: 'app-payments',
  imports: [DatePipe, TableModule],
  template: `
    <dialog #box aria-labelledby="pay-t" (close)="closed.emit()">
      <div class="top"><h2 id="pay-t">Paiements et comptes</h2><button type="button" class="k" (click)="box.close()">Fermer</button></div>
      <p class="warn" role="status">{{ message() }}</p>
      @if (rows()) {
        <section aria-labelledby="pay-1"><h3 id="pay-1">À relancer ({{ late().length }})</h3>
          <p>Un courriel de rappel part tout seul, une seule fois : trois jours après l’inscription sans paiement, ou dès qu’il n’y a plus de séance.</p>
          <p-table [value]="late()" [paginator]="late().length > 10" [rows]="10">
            <ng-template #header><tr><th scope="col" pSortableColumn="name">Nom <p-sortIcon field="name" /></th><th scope="col" pSortableColumn="plan">Forfait <p-sortIcon field="plan" /></th><th scope="col" pSortableColumn="why">Raison <p-sortIcon field="why" /></th><th scope="col">Séances restantes</th><th scope="col">Courriel</th></tr></ng-template>
            <ng-template #body let-r><tr><td><b>{{ r.name }}</b></td><td>{{ r.plan }}</td><td><span class="tag hot">{{ r.why }}</span></td><td>{{ r.left }}</td><td>{{ r.email }}</td></tr></ng-template>
            <ng-template #emptymessage><tr><td colspan="5">Tout le monde est à jour.</td></tr></ng-template>
          </p-table>
        </section>
        <section aria-labelledby="pay-2"><h3 id="pay-2">Paiements reçus ({{ paid().length }})</h3>
          <p-table [value]="paid()" [paginator]="paid().length > 10" [rows]="10">
            <ng-template #header><tr><th scope="col" pSortableColumn="on">Date <p-sortIcon field="on" /></th><th scope="col" pSortableColumn="name">Nom <p-sortIcon field="name" /></th><th scope="col" pSortableColumn="plan">Forfait <p-sortIcon field="plan" /></th><th scope="col" pSortableColumn="price">Montant <p-sortIcon field="price" /></th><th scope="col" pSortableColumn="by">Origine <p-sortIcon field="by" /></th></tr></ng-template>
            <ng-template #body let-p><tr><td>{{ p.on | date: 'yyyy-MM-dd HH:mm' }} @if (p.fresh) { <span class="tag new">Nouveau</span> }</td><td><b>{{ p.name }}</b></td><td>{{ p.plan }}</td><td>{{ price(p.price, 'fr') }}</td><td>{{ p.by }}</td></tr></ng-template>
            <ng-template #emptymessage><tr><td colspan="5">Aucun paiement pour l’instant.</td></tr></ng-template>
          </p-table>
        </section>
        <section aria-labelledby="pay-3"><h3 id="pay-3">Comptes créés ({{ members().length }})</h3>
          <p>Personne dans l’équipe ne voit les mots de passe. Vous pouvez seulement envoyer un code à la personne, qui choisit elle-même son nouveau mot de passe. Elle change son courriel dans son compte.</p>
          <p role="status" class="done">{{ sent() }}</p>
          <p-table [value]="members()" [paginator]="members().length > 10" [rows]="10">
            <ng-template #header><tr><th scope="col" pSortableColumn="email">Courriel <p-sortIcon field="email" /></th><th scope="col" pSortableColumn="name">Inscription <p-sortIcon field="name" /></th><th scope="col" pSortableColumn="createdAt">Créé <p-sortIcon field="createdAt" /></th><th scope="col" pSortableColumn="lastSignIn">Dernière connexion <p-sortIcon field="lastSignIn" /></th><th scope="col">Mot de passe</th></tr></ng-template>
            <ng-template #body let-m><tr><td>{{ m.email }}</td><td>{{ m.name ?? 'Aucune' }}</td><td>{{ m.createdAt | date: 'yyyy-MM-dd' }}</td><td>{{ (m.lastSignIn | date: 'yyyy-MM-dd') ?? 'Jamais' }}</td>
              <td>@if (m.google) { <span class="google">Connexion avec Google</span> } <button type="button" class="k" [attr.aria-label]="'Envoyer un code de mot de passe à ' + m.email" [disabled]="busy()" (click)="reset(m)">Envoyer un code</button></td></tr></ng-template>
            <ng-template #emptymessage><tr><td colspan="5">Aucun compte pour l’instant.</td></tr></ng-template>
          </p-table>
        </section>
      } @else if (!message()) { <p>Chargement…</p> }
    </dialog>
  `,
  styleUrls: ['./panel.css', './list-dialog.css'],
  styles: `section { display: grid; gap: 12px; margin-bottom: 34px; } h3 { font-size: 24px; text-transform: none; } .done { color: var(--leaf); font-weight: 700; } .done:empty { display: none; } .google { display: block; margin-bottom: 6px; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentsDialog {
  private readonly backend = inject(Backend);
  private readonly editor = inject(EditorStore);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly closed = output();
  protected readonly price = formatPrice;
  protected readonly rows = signal<RegistrationRow[] | null>(null);
  protected readonly members = signal<MemberRow[]>([]);
  protected readonly message = signal('');
  protected readonly sent = signal('');
  protected readonly busy = signal(false);
  private readonly since = lastSeen();
  protected readonly paid = computed(() => payments(this.rows() ?? [], this.since));
  protected readonly late = computed(() => due(this.rows() ?? []).map(({ name, email, periods: [p] }) => ({ name, email, plan: p.planName, why: STATES[periodState(p)], left: leftText(p) })));

  constructor() { afterNextRender(() => { this.box().nativeElement.showModal(); void this.load(); }); }
  private async load() {
    const admin = this.editor.admin();
    if (!admin) return;
    try {
      const [rows, members] = await Promise.all([admin.registrations(), admin.members()]);
      this.members.set(members);
      this.rows.set(rows);
      markSeen();
    } catch (e) { this.message.set(this.editor.report(e, 'Les paiements n’ont pas pu être chargés.')); }
  }
  protected async reset(m: MemberRow) {
    this.message.set(''); this.sent.set(''); this.busy.set(true);
    try { await this.editor.admin()?.requestReset(m.email); this.sent.set(this.backend.demo ? `Sur le vrai site, un code partirait à ${m.email}. La version d’essai n’envoie rien.` : `Un code est parti à ${m.email}.`); }
    catch (e) { this.message.set(this.editor.report(e, 'Le code n’a pas pu être envoyé.')); }
    finally { this.busy.set(false); }
  }
}
