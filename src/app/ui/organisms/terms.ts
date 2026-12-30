import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EditableText } from '../atoms/editable-text';
import type { IconName } from '../atoms/icon';
import { Jump } from '../atoms/jump';
import { Reveal } from '../atoms/reveal';
import { IconItem } from '../molecules/icon-item';
import { openSiteTerms } from './site-terms';

@Component({
   
  selector: 'section[appTerms]',
  imports: [EditableText, IconItem, Jump, Reveal],
  template: `
    <div class="wrap">
      <div class="head" appReveal><h2><span appText="etapes.title"></span></h2></div>
      <ol>@for (i of icons; track i) { <li [appIconItem]="i" [textKey]="'etapes.' + ($index + 1)" [appReveal]="$index"></li> }</ol>
      <div class="rules" appReveal><h3><span appText="conditions.title"></span></h3><p><span appText="conditions.text"></span></p><div class="row"><a class="btn" appJump="inscription"><span appText="conditions.cta"></span></a><button type="button" class="btn line" (click)="open()"><span appText="conditions.more"></span></button></div></div>
    </div>
    <ng-content />
  `,
  styles: `
    :host { background: var(--brown); color: var(--cream); }
    ol { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 24px; }
    li ::ng-deep app-icon { color: var(--gold); }
    .rules { display: grid; gap: 12px; justify-items: start; margin-top: 48px; padding-top: 32px; border-top: 3px solid var(--cream); }
    .rules p { max-width: 62ch; }
    .row { display: flex; flex-wrap: wrap; gap: 14px; }
    .btn:not(.line) { --tone: var(--yellow); --on: var(--ink); --hover-bg: var(--brown); }
    .btn:focus-visible { outline-color: var(--cream); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Terms {
  protected readonly open = openSiteTerms;
  protected readonly icons: IconName[] = ['calendar', 'heart', 'mail'];
}
