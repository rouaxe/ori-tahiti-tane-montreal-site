import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import type { TextEntry } from '../core/content/content.model';
import { contrast } from './contrast';
import { EditorStore } from './editor.store';
import { RichInput } from './rich-input';

const COLORS = [
  { value: '', name: 'D’origine' }, { value: '#24190F', name: 'Encre' }, { value: '#FFFDF7', name: 'Blanc' }, { value: '#F3EAD7', name: 'Beige' },
  { value: '#2F5230', name: 'Vert' }, { value: '#4A2E1C', name: 'Brun' }, { value: '#B7371F', name: 'Rouge' }, { value: '#F0C552', name: 'Jaune' },
];

@Component({
  selector: 'app-text-panel',
  imports: [RichInput],
  template: `
    <app-rich-input label="Français" lang="fr" [value]="entry().fr" (changed)="set('fr', $event)" />
    <app-rich-input label="Anglais" lang="en" [value]="entry().en" (changed)="set('en', $event)" />
    <div class="f"><label [for]="'size'">Taille</label>
      <div class="row nowrap"><button type="button" class="k" aria-label="A−, plus petit" (click)="size(-5)">A−</button><input id="size" type="range" min="50" max="180" step="5" [value]="entry().size ?? 100" (input)="set('size', +$any($event.target).value)"><button type="button" class="k" aria-label="A+, plus grand" (click)="size(5)">A+</button><output>{{ entry().size ?? 100 }} %</output></div>
    </div>
    <div class="f" role="group" aria-labelledby="col"><span class="l" id="col">Couleur</span>
      <div class="row">@for (c of colors; track c.value) { <button type="button" class="k swatch" [style.background]="c.value || null" [attr.aria-label]="c.name" [title]="c.name" [attr.aria-pressed]="(entry().color ?? '') === c.value" (click)="set('color', c.value || undefined)">{{ c.value ? '' : 'Aa' }}</button> }</div>
      <p class="warn" role="status">{{ weak() ? 'Attention : ce texte est difficile à lire sur ce fond.' : '' }}</p>
    </div>
    <div class="f" role="group" aria-labelledby="ali"><span class="l" id="ali">Alignement</span>
      <div class="row">@for (a of aligns; track a.name) { <button type="button" class="k" [attr.aria-pressed]="entry().align === a.value" (click)="set('align', a.value)">{{ a.name }}</button> }</div>
    </div>
    <button type="button" class="k start" (click)="restore()">Remettre le texte d’origine</button>
  `,
  styleUrl: './panel.css',
  styles: '.nowrap { flex-wrap: nowrap; } .swatch { width: 46px; padding: 0; } .swatch[aria-pressed=true] { outline: 3px solid var(--red); outline-offset: 2px; background: var(--card); color: var(--ink); } .start { justify-self: start; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextPanel {
  private readonly editor = inject(EditorStore);
  readonly key = input.required<string>();
  protected readonly colors = COLORS;
  protected readonly aligns = [{ value: undefined, name: 'D’origine' }, { value: 'left', name: 'Gauche' }, { value: 'center', name: 'Centre' }, { value: 'right', name: 'Droite' }] as const;
  protected readonly entry = computed<TextEntry>(() => this.editor.content().texts[this.key()] ?? { fr: '', en: '' });
  protected readonly weak = signal(false);

  constructor() {
    effect(onCleanup => {
      this.entry();
      const t = setTimeout(() => {
        const el = document.querySelector<HTMLElement>(`[data-edit="text:${this.key()}"]`);
        // Seuil WCAG AA : 3 pour les grands titres, 4,5 pour le reste
        if (el) this.weak.set(contrast(el) < (parseFloat(getComputedStyle(el).fontSize) >= 24 ? 3 : 4.5));
      }, 450);
      onCleanup(() => clearTimeout(t));
    });
  }
  protected set<K extends keyof TextEntry>(field: K, value: TextEntry[K]) {
    const now = this.entry(), key = this.key();
    this.editor.update('texts', `${key}.${field}`, t => { const next = { ...now, [field]: value }; if (value === undefined) delete next[field]; t[key] = next; });
  }
  protected size(d: number) { this.set('size', Math.min(180, Math.max(50, (this.entry().size ?? 100) + d))); }
  protected restore() { const key = this.key(); this.editor.update('texts', `${key}.reset`, t => { delete t[key]; }); }
}
