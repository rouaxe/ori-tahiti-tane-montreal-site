import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { plain } from '@shared/mail';
import type { SectionId } from '../core/content/content.model';
import { SITE_TERMS } from '../core/content/default-content';
import { EditorStore } from './editor.store';
import { GalleryPanel } from './gallery-panel';

@Component({
  selector: 'app-section-panel',
  imports: [GalleryPanel],
  template: `
    <label class="tick"><input type="checkbox" [checked]="!hidden()" (change)="show($any($event.target).checked)">Afficher cette section sur le site</label>
    @switch (key()) {
      @case ('galerie') { <app-gallery-panel key="" /> }
      @case ('forfaits') {
        <div class="f"><span class="l">Forfaits</span><div class="row">@for (p of editor.content().plans; track p.id) { <button type="button" class="k" (click)="editor.target.set({ kind: 'plan', key: p.id })">{{ p.name.fr }}, {{ p.price }} $</button> }</div></div>
        <button type="button" class="k main" (click)="addPlan()">Ajouter un forfait</button>
      }
      @case ('nouvelles') {
        @if (editor.content().news.length) { <div class="f"><span class="l">Textes et images</span><div class="row">@for (n of editor.content().news; track n.id) { <button type="button" class="k" (click)="editor.target.set({ kind: 'news', key: n.id })">{{ plain(n.title.fr) || 'Sans titre' }}</button> }</div></div> }
        <button type="button" class="k main" (click)="addNews()">Ajouter un texte ou une image</button>
      }
      @case ('conditions') {
        <p>Cliquez sur un texte de la section, ou choisissez une partie de la fenêtre « Conditions du site ». Les crédits photo s’y ajoutent tout seuls.</p>
        <div class="row">@for (k of siteTerms; track k) { <button type="button" class="k" (click)="editor.target.set({ kind: 'text', key: k + '.title' })">Titre : {{ name(k) }}</button><button type="button" class="k" (click)="editor.target.set({ kind: 'text', key: k + '.text' })">Texte : {{ name(k) }}</button> }</div>
      }
      @default { <p>Cliquez sur un texte ou une photo de la section pour le modifier.</p> }
    }
  `,
  styleUrl: './panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionPanel {
  protected readonly editor = inject(EditorStore);
  readonly key = input.required<string>();
  protected readonly hidden = computed(() => this.editor.content().hidden.includes(this.key() as SectionId));
  protected show(on: boolean) { const id = this.key() as SectionId; this.editor.update('hidden', `hide${Date.now()}`, l => (on ? l.filter(x => x !== id) : [...l, id])); }
  protected readonly plain = plain;
  protected readonly siteTerms = SITE_TERMS;
  protected name(key: string) { return plain(this.editor.content().texts[`${key}.title`].fr); }
  protected addPlan() {
    const id = `forfait-${Date.now().toString(36)}`;
    this.editor.update('plans', id, l => { l.push({ id, name: { fr: 'Nouveau forfait', en: 'New plan' }, price: 0, sessions: 4, months: 1, unit: { fr: 'par mois', en: 'per month' }, description: { fr: 'Décrivez ce forfait.', en: 'Describe this plan.' } }); });
    this.editor.target.set({ kind: 'plan', key: id });
  }
  protected addNews() {
    const id = `texte-${Date.now().toString(36)}`;
    this.editor.update('news', id, l => { l.unshift({ id, title: { fr: 'Nouveau titre', en: 'New title' }, text: { fr: 'Écrivez votre texte ici.', en: 'Write your text here.' } }); });
    this.editor.target.set({ kind: 'news', key: id });
  }
}
