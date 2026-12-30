import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LangService } from '../../core/i18n/lang.service';

/** Une seule langue visible, qui roule vers l'autre au survol. Sur écran tactile, l'autre langue est affichée. */
@Component({
  selector: 'app-lang-switch',
  imports: [RouterLink],
  template: `<a [routerLink]="lang.other() === 'en' ? '/en' : '/'" [attr.hreflang]="lang.other()" [attr.lang]="lang.other()" [attr.aria-label]="lang.ui('otherLang')"
    [class.done]="done()" (click)="done.set(true)" (pointerleave)="done.set(false)" (blur)="done.set(false)"><span>{{ lang.lang().toUpperCase() }}</span><span>{{ lang.other().toUpperCase() }}</span></a>`,
  styles: `
    a { position: relative; display: grid; place-items: center; overflow: hidden; width: 52px; height: 48px; font-weight: 800; font-size: 16px; text-decoration: none; }
    span { grid-area: 1/1; transition: transform 320ms var(--out); }
    span:nth-child(2) { transform: translateY(48px); color: var(--leaf); }
    a:not(.done):focus-visible span:nth-child(1) { transform: translateY(-48px); }
    a:not(.done):focus-visible span:nth-child(2) { transform: none; }
    @media (hover: hover) { a:not(.done):hover span:nth-child(1) { transform: translateY(-48px); } a:not(.done):hover span:nth-child(2) { transform: none; } }
    @media (hover: none) { a span:nth-child(1) { transform: translateY(-48px); } a span:nth-child(2) { transform: none; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LangSwitch {
  protected readonly lang = inject(LangService);
  protected readonly done = signal(false);
}
