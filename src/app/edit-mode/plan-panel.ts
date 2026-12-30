import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { planTerms } from '@shared/defaults';
import type { Localized, Plan } from '../core/content/content.model';
import { EditorStore } from './editor.store';

@Component({
  selector: 'app-plan-panel',
  template: `
    @if (plan(); as p) {
      <div class="f"><label for="price">Prix en dollars, taxes comprises</label><input id="price" class="input" type="number" min="0" max="9999" step="0.01" [value]="p.price" (input)="price($any($event.target).value)"></div>
      <div class="f"><label for="sessions">Nombre de séances comprises</label><input id="sessions" class="input" type="number" min="1" max="200" step="1" [value]="terms().sessions" (input)="whole('sessions', $any($event.target).value, 1, 200)"></div>
      <div class="f"><label for="months">Durée en mois</label><input id="months" class="input" type="number" min="0" max="24" step="1" aria-describedby="months-h" [value]="terms().months" (input)="whole('months', $any($event.target).value, 0, 24)"><p class="hint" id="months-h">Écrivez 0 si le forfait dure jusqu’à la dernière séance.</p></div>
      @for (f of fields; track f.id) {
        <div class="f"><label [for]="f.id">{{ f.label }}</label>
          @if (f.part === 'description') { <textarea class="input" rows="3" [id]="f.id" [value]="p[f.part][f.lang]" (input)="text(f.part, f.lang, $any($event.target).value)"></textarea> }
          @else { <input class="input" [id]="f.id" [value]="p[f.part][f.lang]" (input)="text(f.part, f.lang, $any($event.target).value)"> }
        </div>
      }
      <label class="tick"><input type="checkbox" [checked]="p.featured ?? false" (change)="set({ featured: $any($event.target).checked })">Mettre ce forfait en avant</label>
      <div class="row">
        <button type="button" class="k" [disabled]="at() === 0" (click)="move(-1)">Avancer</button>
        <button type="button" class="k" [disabled]="at() === count() - 1" (click)="move(1)">Reculer</button>
        <button type="button" class="k danger" [disabled]="count() < 2" (click)="remove()">Retirer</button>
      </div>
    }
  `,
  styleUrl: './panel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanPanel {
  private readonly editor = inject(EditorStore);
  readonly key = input.required<string>();
  protected readonly fields = (['name', 'unit', 'description'] as const).flatMap((part, i) => (['fr', 'en'] as const).map(lang => ({ id: `${part}-${lang}`, part, lang, label: `${['Nom', 'Durée', 'Description'][i]} en ${lang === 'fr' ? 'français' : 'anglais'}` })));
  protected readonly count = computed(() => this.editor.content().plans.length);
  protected readonly at = computed(() => this.editor.content().plans.findIndex(p => p.id === this.key()));
  protected readonly plan = computed<Plan | undefined>(() => this.editor.content().plans[this.at()]);
  protected set(p: Partial<Plan>) { const i = this.at(); this.editor.update('plans', `${this.key()}.${Object.keys(p)[0]}`, l => { l[i] = { ...l[i], ...p }; }); }
  protected readonly terms = computed(() => { const p = this.plan(); return p ? planTerms(p) : { sessions: 1, months: 0 }; });
  protected whole(part: 'sessions' | 'months', v: string, min: number, max: number) { const n = Number(v); if (v !== '' && Number.isInteger(n) && n >= min && n <= max) this.set({ [part]: n }); }
  protected price(v: string) { const n = Number(v.replace(',', '.')); if (v !== '' && Number.isFinite(n) && n >= 0 && n < 10000) this.set({ price: Math.round(n * 100) / 100 }); }
  protected text(part: 'name' | 'unit' | 'description', lang: keyof Localized, value: string) { const p = this.plan(); if (p) this.set({ [part]: { ...p[part], [lang]: value } }); }
  protected move(d: number) { this.editor.moveItem('plans', this.at(), d); }
  protected remove() { this.editor.removeItem('plans', this.at()); this.editor.target.set({ kind: 'section', key: 'forfaits' }); }
}
