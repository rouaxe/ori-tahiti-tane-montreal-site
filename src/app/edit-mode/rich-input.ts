import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { cleanHtml } from './rich-text';

/** Zone de texte avec gras, italique et souligné. */
@Component({
  selector: 'app-rich-input',
  template: `
    <span class="l" [id]="id + '-l'">{{ label() }}</span>
    <div class="row">
      @for (b of buttons; track b.cmd) { <button type="button" class="k" [attr.aria-label]="b.name + ', ' + label()" [title]="b.name" [style]="b.style" (mousedown)="$event.preventDefault()" (click)="format(b.cmd)">{{ b.letter }}</button> }
    </div>
    <div #box class="input" contenteditable="true" role="textbox" aria-multiline="true" tabindex="0" [attr.aria-labelledby]="id + '-l'" [attr.lang]="lang()" (input)="emit()" (paste)="paste($event)"></div>
  `,
  styleUrl: './panel.css',
  styles: ':host { gap: 8px; } .l { font-weight: 700; } .k { padding: 6px 13px; min-width: 46px; } .input { max-height: 240px; overflow-y: auto; overflow-wrap: anywhere; font: 400 17px/1.5 var(--body); }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RichInput {
  private static count = 0;
  protected readonly id = `rich${RichInput.count++}`;
  protected readonly buttons = [
    { cmd: 'bold', letter: 'G', name: 'Gras', style: 'font-weight:800' },
    { cmd: 'italic', letter: 'I', name: 'Italique', style: 'font-style:italic' },
    { cmd: 'underline', letter: 'S', name: 'Souligné', style: 'text-decoration:underline' },
  ];
  readonly label = input.required<string>();
  readonly lang = input('fr');
  readonly value = input.required<string>();
  readonly changed = output<string>();
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private last: string | null = null;

  constructor() {
    effect(() => {
      const v = this.value();
      if (v === this.last) return; // écrit ici même : ne pas déplacer le curseur
      this.last = v;
      const parsed = new DOMParser().parseFromString(v, 'text/html').body;
      this.box().nativeElement.innerHTML = cleanHtml(parsed);
    });
  }
  protected emit() { this.last = cleanHtml(this.box().nativeElement); this.changed.emit(this.last); }
  protected paste(e: ClipboardEvent) { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') ?? ''); }
  protected format(cmd: string) {
    const el = this.box().nativeElement, sel = getSelection();
    if (!sel) return;
    // Rien de sélectionné : la mise en forme s'applique à tout le texte
    if (!el.contains(sel.anchorNode)) { el.focus(); sel.selectAllChildren(el); } else if (sel.isCollapsed) sel.selectAllChildren(el);
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand(cmd);
    this.emit();
  }
}
