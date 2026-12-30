import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Backend } from '../../core/backend/backend';
import { LangService } from '../../core/i18n/lang.service';
import { EditableText } from '../atoms/editable-text';
import { Icon } from '../atoms/icon';
import { Reveal } from '../atoms/reveal';
import { RegistrationForm } from './registration-form';

@Component({
   
  selector: 'section[appRegistration]',
  imports: [EditableText, Icon, RegistrationForm, Reveal],
  template: `
    <div class="wrap">
      <div class="head" appReveal><h2><span appText="inscription.title"></span></h2><p><span appText="inscription.intro"></span></p>
        @if (backend.demo) { <p class="note"><app-icon name="lock" /><strong>{{ lang.ui('demoWarn') }}</strong></p> }
      </div>
      @if (backend.ready) {
        @defer (hydrate on viewport; hydrate on interaction) { <app-registration-form /> } @placeholder { <div class="wait"></div> }
      } @else { <p class="note"><app-icon name="calendar" /><strong>{{ lang.ui('notReady') }}</strong></p> }
    </div>
    <ng-content />
  `,
  styles: `
    :host { border-top: 1px solid var(--line); }
    .head { max-width: 900px; }
    .note { display: flex; gap: 10px; align-items: center; color: var(--leaf); }
    .note strong { color: var(--ink); }
    .wait { min-height: 520px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrationSection {
  protected readonly backend = inject(Backend);
  protected readonly lang = inject(LangService);
}
