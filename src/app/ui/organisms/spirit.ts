import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EditableText } from '../atoms/editable-text';
import type { IconName } from '../atoms/icon';
import { Reveal } from '../atoms/reveal';
import { IconItem } from '../molecules/icon-item';

@Component({
   
  selector: 'section[appSpirit]',
  imports: [EditableText, IconItem, Reveal],
  template: `
    <div class="wrap">
      <div class="head" appReveal><h2><span appText="esprit.title"></span></h2><p><span appText="esprit.intro"></span></p></div>
      <ul>@for (i of icons; track i) { <li [appIconItem]="i" [textKey]="'esprit.' + ($index + 1)" [appReveal]="$index"></li> }</ul>
    </div>
    <ng-content />
  `,
  styles: `
    ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(250px, 100%), 1fr)); }
    li { padding: 0 24px; border-left: 3px solid var(--leaf); --mark: var(--leaf); }
    li:nth-child(1) { --mark: var(--red); }
    li:nth-child(3) { --mark: #7A4A26; }
    li ::ng-deep app-icon { color: var(--mark); }
    @media (max-width: 1080px) { li { padding-block: 14px; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Spirit {
  protected readonly icons: IconName[] = ['flame', 'spear', 'drum', 'circle'];
}
