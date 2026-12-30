import { Injectable, computed, inject, signal } from '@angular/core';
import { type AdminBackend, AdminError } from '../core/backend/backend';
import type { ContentPatch, SiteContent } from '../core/content/content.model';
import { ContentStore } from '../core/content/content.store';

export type Target =
  | { kind: 'text' | 'photo' | 'plan' | 'news' | 'section'; key: string }
  | { kind: 'gallery'; key: string }
  | { kind: 'mail' | 'password'; key: '' };

/** État du mode édition : zone choisie, annulation, enregistrement. */
@Injectable()
export class EditorStore {
  private readonly store = inject(ContentStore);
  readonly content = this.store.content;
  readonly admin = signal<AdminBackend | null>(null);
  readonly target = signal<Target | null>(null);
  readonly note = signal('');
  readonly busy = signal(false);
  readonly expired = signal(false);
  private readonly saved = signal('{}');
  private readonly past = signal<ContentPatch[]>([]);
  readonly canUndo = computed(() => this.past().length > 0);
  readonly dirty = computed(() => JSON.stringify(this.store.patch()) !== this.saved());
  private lastTag = '';
  private lastTime = 0;

  start(): void { this.saved.set(JSON.stringify(this.store.patch())); this.past.set([]); this.note.set(''); }

  /** Modifie une partie du contenu. Les petites retouches successives d'un même réglage s'annulent d'un seul coup. */
  update<K extends keyof SiteContent>(part: K, tag: string, fn: (value: SiteContent[K]) => SiteContent[K] | void): void {
    const now = Date.now(), before = this.store.patch();
    // Textes et photos : seules les entrées modifiées sont gardées. Listes : la liste entière.
    const own = this.store.patch()[part] ?? (part === 'texts' || part === 'photos' ? ({} as SiteContent[K]) : this.content()[part]);
    const draft = structuredClone(own);
    const next = fn(draft) ?? draft;
    if (tag !== this.lastTag || now - this.lastTime > 1500) this.past.update(p => [...p.slice(-99), before]);
    this.lastTag = tag; this.lastTime = now;
    this.note.set('');
    this.store.patch.update(p => ({ ...p, [part]: next }));
  }

  moveItem(part: 'plans' | 'news' | 'gallery', i: number, by: number): void { this.update(part, `move${Date.now()}`, (l: unknown[]) => { l.splice(i + by, 0, ...l.splice(i, 1)); }); }
  removeItem(part: 'plans' | 'news' | 'gallery', i: number): void { this.update(part, `del${Date.now()}`, (l: unknown[]) => { l.splice(i, 1); }); }

  undo(): void {
    const last = this.past().at(-1);
    if (last === undefined) return;
    this.past.update(p => p.slice(0, -1));
    this.lastTag = '';
    this.store.patch.set(last);
    const t = this.target();
    if (t && (t.kind === 'plan' || t.kind === 'news' || t.kind === 'gallery')) this.target.set(null);
  }

  async save(): Promise<boolean> {
    const admin = this.admin();
    if (!admin || this.busy()) return false;
    const patch = this.store.patch();
    this.busy.set(true);
    try {
      await admin.saveContent(patch);
      this.saved.set(JSON.stringify(patch));
      this.note.set('Enregistré');
      return true;
    } catch (e) {
      this.report(e, 'L’enregistrement n’a pas abouti. Vos changements sont toujours là : réessayez.');
      return false;
    } finally {
      this.busy.set(false);
    }
  }

  discard(): void { this.store.patch.set(JSON.parse(this.saved()) as ContentPatch); this.past.set([]); }

  report(e: unknown, fallback: string): string {
    const text = e instanceof AdminError ? e.message : fallback;
    this.note.set(text);
    if (e instanceof AdminError && e.expired) this.expired.set(true);
    return text;
  }
}
