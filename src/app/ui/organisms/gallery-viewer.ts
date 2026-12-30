import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import type { GalleryPhoto } from '../../core/content/content.model';
import { LangService } from '../../core/i18n/lang.service';
import { ScrollService } from '../../core/scroll.service';
import { Icon } from '../atoms/icon';

/** Fenêtre centrée de la galerie : flèches, clavier, glissement du doigt et miniatures. */
@Component({
  selector: 'app-gallery-viewer',
  imports: [Icon],
  template: `
    <dialog #box tabindex="-1" [attr.aria-label]="lang.ui('gallery')" (close)="closed()" (click)="outside($event)" (keydown.arrowleft)="step(-1)" (keydown.arrowright)="step(1)">
      @if (shown(); as p) {
        <div class="top"><p class="count" aria-live="polite">{{ at() + 1 }} / {{ photos().length }}</p><button type="button" class="ctl" [attr.aria-label]="lang.ui('close')" (click)="box.close()"><app-icon name="close" /></button></div>
        <div class="stage" (pointerdown)="startX = $event.clientX" (pointerup)="swipe($event)">
          <button type="button" class="ctl prev" [attr.aria-label]="lang.ui('prevPhoto')" (click)="step(-1)"><app-icon name="left" /></button>
          @for (one of [p]; track one) { <img [src]="one.src" [alt]="lang.pick(one.alt)" [style.--from]="dir() * 28 + 'px'" draggable="false"> }
          <button type="button" class="ctl next" [attr.aria-label]="lang.ui('nextPhoto')" (click)="step(1)"><app-icon name="right" /></button>
        </div>
        <p class="caption">{{ lang.pick(p.caption) }}</p>
        <div class="strip">@for (t of photos(); track $index) { <button type="button" [attr.aria-current]="$index === at() ? 'true' : null" [attr.aria-label]="'Photo ' + ($index + 1) + ' : ' + lang.pick(t.caption)" (click)="show($index)"><img [src]="t.src" alt=""></button> }</div>
      }
    </dialog>
  `,
  styles: `
    dialog { width: min(940px, 92vw); height: min(660px, 82dvh); max-width: none; max-height: none; margin: auto; padding: 14px clamp(12px, 2vw, 24px) 18px; border: 0; background: #17100A; color: var(--cream); overflow: hidden; }
    dialog[open] { display: grid; grid-template-rows: auto minmax(0, 1fr) auto auto; gap: 12px; animation: open 260ms var(--out); }
    dialog::backdrop { background: rgb(36 25 15 / .62); }
    @keyframes open { from { opacity: 0; transform: scale(.98); } to { opacity: 1; transform: none; } }
    @keyframes slide { from { opacity: 0; transform: translateX(var(--from, 24px)); } to { opacity: 1; transform: none; } }
    .top { display: flex; justify-content: space-between; align-items: center; }
    .count { font: 400 24px/1.3 var(--display); }
    .ctl { flex: none; display: grid; place-items: center; width: 52px; height: 52px; padding: 0; border: 0; background: var(--leaf); color: #fff; cursor: pointer; transition: background-color 180ms ease, color 180ms ease, transform 160ms var(--out); }
    .ctl:active { transform: scale(.94); }
    .stage { display: flex; align-items: center; gap: clamp(8px, 2vw, 28px); min-height: 0; }
    .stage > img { flex: 1; min-width: 0; width: 0; height: 100%; object-fit: contain; touch-action: pan-y; animation: slide 320ms var(--out); }
    .caption { text-align: center; font-size: 18px; }
    .strip { display: flex; gap: 8px; max-width: 100%; margin-inline: auto; padding: 4px; overflow-x: auto; scrollbar-width: thin; }
    .strip button { flex: none; width: 78px; height: 54px; padding: 0; border: 0; background: none; cursor: pointer; opacity: .55; transition: opacity 180ms ease; }
    .strip button[aria-current] { opacity: 1; outline: 3px solid #F7A823; outline-offset: 1px; }
    .strip button:focus-visible { opacity: 1; outline: 3px solid #fff; }
    .strip img { width: 100%; height: 100%; object-fit: cover; }
    @media (hover: hover) { .ctl:hover { background: #F7A823; color: var(--ink); } .strip button:hover { opacity: 1; } }
    @media (max-width: 700px) { dialog { height: min(560px, 80dvh); } .stage { position: relative; } .prev, .next { position: absolute; bottom: 0; z-index: 1; } .prev { left: 0; } .next { right: 0; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryViewer {
  protected readonly lang = inject(LangService);
  private readonly scroll = inject(ScrollService);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');
  readonly photos = input.required<GalleryPhoto[]>();
  protected readonly at = signal(0);
  protected readonly dir = signal(1);
  protected readonly isOpen = signal(false);
  protected readonly shown = computed(() => (this.isOpen() ? this.photos()[this.at()] : undefined));
  protected startX = 0;

  open(i: number): void {
    this.scroll.stop();
    this.at.set(i);
    this.isOpen.set(true);
    this.box().nativeElement.showModal();
    document.documentElement.style.overflow = 'hidden';
  }
  protected closed() { this.isOpen.set(false); document.documentElement.style.overflow = ''; }
  protected show(i: number) { this.dir.set(i < this.at() ? -1 : 1); this.at.set(i); this.follow(); }
  protected step(d: number) { const n = this.photos().length; this.dir.set(d); this.at.set((this.at() + d + n) % n); this.follow(); }
  protected swipe(e: PointerEvent) { const d = e.clientX - this.startX; if (Math.abs(d) > 45) this.step(d < 0 ? 1 : -1); }
  protected outside(e: MouseEvent) {
    if (e.target !== this.box().nativeElement || e.detail === 0) return;
    const r = this.box().nativeElement.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.box().nativeElement.close();
  }
  /** Garde la miniature choisie visible dans la bande. */
  private follow() {
    const strip = this.box().nativeElement.querySelector<HTMLElement>('.strip'), th = strip?.children[this.at()] as HTMLElement | undefined;
    if (strip && th) strip.scrollTo({ left: th.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + 39, behavior: this.scroll.still ? 'auto' : 'smooth' });
  }
}
