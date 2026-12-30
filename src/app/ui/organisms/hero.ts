import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';
import { ScrollService } from '../../core/scroll.service';
import { EditablePhoto } from '../atoms/editable-photo';
import { EditableText } from '../atoms/editable-text';
import { Icon } from '../atoms/icon';
import { Jump } from '../atoms/jump';

@Component({
   
  selector: 'section[appHero]',
  imports: [EditablePhoto, EditableText, Icon, Jump],
  template: `
    <div class="prints"><app-photo key="hero.1" [eager]="true" /><app-photo key="hero.2" [eager]="true" /><app-photo key="hero.3" [eager]="true" /></div>
    <h1><span appText="hero.title"></span><span class="sr"> Montréal</span></h1>
    <div class="band">
      <p class="city"><span appText="hero.city"></span></p>
      <p><span appText="hero.lead"></span></p>
      <div class="actions"><a class="btn" appJump="inscription"><span appText="hero.cta"></span><app-icon name="arrow" /></a><a class="btn line" appJump="forfaits"><span appText="hero.plans"></span></a></div>
    </div>
    <ng-content />
  `,
  styles: `
    :host { padding: 0 var(--gutter); }
    .prints { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    app-photo { height: clamp(300px, 42vw, 600px); background: var(--leaf-soft); animation: unveil 900ms var(--in-out) both; }
    app-photo:nth-child(2) { background: var(--orange); animation-delay: 110ms; }
    app-photo:nth-child(3) { background: var(--sand); animation-delay: 220ms; }
    /* Photo en une encre, posée sur l'aplat de couleur */
    app-photo ::ng-deep img { mix-blend-mode: multiply; filter: grayscale(1) contrast(1.1) brightness(1.3); transform: scale(1.04); transform-origin: 50% 0; animation: settle 1600ms var(--out) both; }
    h1 { position: relative; z-index: 2; width: fit-content; margin: -.72em auto 0; padding: .1em .3em 0; background: var(--paper); font-size: min(10.5vw, 205px); line-height: 1.22; text-transform: uppercase; white-space: nowrap; animation: rise 900ms 380ms var(--out) both; }
    .band { position: relative; z-index: 2; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 20px 48px; align-items: center; margin-top: 14px; padding: 22px 0; border-block: 6px solid var(--ink); background: var(--paper); animation: rise 800ms 520ms var(--out) both; }
    .city { font: 400 clamp(38px, 4.4vw, 64px)/1.24 var(--display); text-transform: uppercase; color: var(--red); }
    .actions { display: flex; flex-wrap: wrap; gap: 14px; }
    @media (max-width: 1080px) { .band { grid-template-columns: 1fr; } }
    @media (max-width: 860px) { .prints { gap: 6px; } h1 { font-size: 13vw; } }
    @media (max-width: 620px) { .actions > * { width: 100%; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Hero {
  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, scroll = inject(ScrollService), destroy = inject(DestroyRef);
    // Les trois images glissent à des vitesses légèrement différentes pendant la descente
    afterNextRender(() => {
      if (scroll.still) return;
      const prints = [...host.querySelectorAll<HTMLElement>('app-photo')], speed = [.05, .12, .08];
      const move = () => { if (scrollY < innerHeight * 1.3) prints.forEach((p, i) => (p.style.translate = `0 ${scrollY * speed[i]}px`)); };
      addEventListener('scroll', move, { passive: true });
      destroy.onDestroy(() => removeEventListener('scroll', move));
    });
  }
}
