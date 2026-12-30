import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EditablePhoto } from '../atoms/editable-photo';
import { EditableText } from '../atoms/editable-text';
import { Reveal } from '../atoms/reveal';

@Component({
   
  selector: 'section[appRaatira]',
  imports: [EditablePhoto, EditableText, Reveal],
  template: `
    <div class="wrap">
      <app-photo key="raatira" appReveal [wipe]="true" />
      <div class="words" appReveal="1">
        <h2><span appText="raatira.title"></span></h2><p><span appText="raatira.1"></span></p><p><span appText="raatira.2"></span></p><p class="thanks"><span appText="raatira.thanks"></span></p>
      </div>
    </div>
    <ng-content />
  `,
  styles: `
    :host { background: var(--leaf); color: var(--card); overflow: hidden; }
    :host(.section) .wrap { display: grid; grid-template-columns: 1fr 1.15fr; gap: 56px; align-items: stretch; padding-block: 0; }
    app-photo { min-height: 600px; }
    .words { display: grid; gap: 18px; align-content: center; padding: 64px 0; font-size: 20px; }
    h2 { font-size: clamp(42px, 5.4vw, 80px); }
    .thanks { font: 400 38px/1.4 var(--display); color: var(--gold); }
    @media (max-width: 860px) { :host(.section) .wrap { grid-template-columns: 1fr; gap: 0; padding-inline: 0; } .words { padding: 36px 20px 56px; } app-photo { min-height: 0; height: 380px; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Raatira {}
