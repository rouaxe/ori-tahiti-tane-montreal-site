import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ContentStore } from '../../core/content/content.store';
import { EditableText } from '../atoms/editable-text';
import { Reveal } from '../atoms/reveal';
import { PlanCard } from '../molecules/plan-card';

@Component({
   
  selector: 'section[appPlans]',
  imports: [EditableText, PlanCard, Reveal],
  template: `
    <div class="wrap">
      <div class="head" appReveal><h2><span appText="forfaits.title"></span></h2><p><span appText="forfaits.intro"></span></p></div>
      <ul>@for (p of store.content().plans; track p.id) { <li [appPlan]="p" [appReveal]="$index"></li> }</ul>
    </div>
    <ng-content />
  `,
  styles: `
    :host { background: var(--card); border-top: 6px solid var(--ink); }
    ul { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); padding-left: 3px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Plans {
  protected readonly store = inject(ContentStore);
}
