import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Directive, ElementRef, PLATFORM_ID, inject, input, output } from '@angular/core';
import { ContentStore } from '../../core/content/content.store';
import { ScrollService } from '../../core/scroll.service';
import { LangService } from '../../core/i18n/lang.service';

/** Lien vers une section de la page, avec descente fluide. Disparaît avec sa section. Reste un vrai lien sans JavaScript. */
@Directive({ selector: 'a[appJump]', host: { '[hidden]': '!store.isShown(target())', '[attr.href]': 'href()', '(click)': 'go($event)' } })
export class Jump {
  private readonly scroll = inject(ScrollService);
  protected readonly store = inject(ContentStore);
  private readonly lang = inject(LangService);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly target = input.required<string>({ alias: 'appJump' });
  readonly jumped = output();

  protected href() { return `${this.lang.lang() === 'en' ? 'en' : ''}#${this.target()}`; }
  protected go(e: MouseEvent) {
    this.jumped.emit();
    if (!this.browser || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    this.el.closest('details')?.removeAttribute('open');
    try { history.replaceState(history.state, '', `${location.pathname}${location.search}#${this.target()}`); } catch { /* adresse protégée */ }
    this.scroll.to(this.target());
    // Le clavier et les lecteurs d'écran suivent la descente
    const section = this.doc.getElementById(this.target());
    if (section && e.detail === 0) { section.tabIndex = -1; section.focus({ preventScroll: true }); }
  }
}
