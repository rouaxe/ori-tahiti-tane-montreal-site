import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { EditableText } from '../atoms/editable-text';
import { Icon, type IconName } from '../atoms/icon';

/** Une icône, un titre et un court texte : piliers du groupe et étapes d'inscription. */
@Component({
   
  selector: 'li[appIconItem]',
  imports: [EditableText, Icon],
  template: `<app-icon [name]="icon()" /><h3><span [appText]="textKey() + '.title'"></span></h3><p><span [appText]="textKey() + '.text'"></span></p>`,
  styles: `
    :host { display: grid; gap: 10px; align-content: start; }
    app-icon { width: 64px; height: 64px; transition: transform 300ms var(--out); }
    @media (hover: hover) { :host(:hover) app-icon { transform: translateY(-6px) rotate(-6deg); } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconItem {
  readonly icon = input.required<IconName>({ alias: 'appIconItem' });
  readonly textKey = input.required<string>();
}
