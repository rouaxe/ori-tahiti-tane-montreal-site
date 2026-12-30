import { Directive, ElementRef, afterNextRender, inject, input } from '@angular/core';
import { ScrollService } from '../../core/scroll.service';

/** Fait apparaître un bloc quand il entre dans l'écran. Sans JavaScript, le bloc est simplement visible. */
@Directive({ selector: '[appReveal]' })
export class Reveal {
  /** Rang dans la liste : chaque élément arrive un peu après le précédent. */
  readonly order = input(0, { alias: 'appReveal', transform: (v: number | string) => Number(v) || 0 });
  readonly wipe = input(false);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, scroll = inject(ScrollService);
    afterNextRender(() => {
      if (scroll.still || el.getBoundingClientRect().top < innerHeight) return;
      el.style.setProperty('--delay', `${this.order() * 80}ms`);
      el.classList.add('reveal');
      if (this.wipe()) el.classList.add('wipe');
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
        el.classList.add('seen');
        io.disconnect();
        setTimeout(() => el.classList.remove('reveal', 'wipe', 'seen'), 1500);
      }, { rootMargin: '0px 0px -10% 0px' });
      io.observe(el);
    });
  }
}
