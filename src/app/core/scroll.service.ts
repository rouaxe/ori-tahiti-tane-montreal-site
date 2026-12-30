import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';

/** Descente fluide jusqu'à une section. S'arrête dès que la personne reprend la main. */
@Injectable({ providedIn: 'root' })
export class ScrollService {
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private frame = 0;

  constructor() {
    if (this.browser) for (const e of ['wheel', 'touchstart', 'keydown']) addEventListener(e, () => this.stop(), { passive: true });
  }
  get still(): boolean { return this.browser && matchMedia('(prefers-reduced-motion: reduce)').matches; }
  stop(): void { cancelAnimationFrame(this.frame); }

  to(id: string): void {
    const el = this.doc.getElementById(id);
    if (el) this.toElement(el);
  }
  toElement(el: HTMLElement): void {
    this.stop();
    if (this.still) return scrollTo(0, this.goal(el));
    const from = scrollY, time = Math.min(1500, 600 + Math.abs(this.goal(el) - from) * .16);
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const p = Math.min(1, (now - start) / time), eased = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
      // Le but est recalculé : des images qui se chargent en route peuvent le déplacer
      scrollTo(0, from + (this.goal(el) - from) * eased);
      if (p < 1) this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }
  private goal(el: HTMLElement): number {
    const y = el.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0);
    return Math.max(0, Math.min(y, this.doc.documentElement.scrollHeight - innerHeight));
  }
}
