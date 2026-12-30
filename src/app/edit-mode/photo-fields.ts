import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { Photo } from '../core/content/content.model';

/** Cadrage et description d'une photo. */
@Component({
  selector: 'app-photo-fields',
  template: `
    <div class="f" role="group" aria-labelledby="crop"><span class="l" id="crop">Cadrage</span>
      <label>Gauche, droite<input type="range" min="0" max="100" [value]="photo().x ?? 50" (input)="changed.emit({ x: +$any($event.target).value })"></label>
      <label>Haut, bas<input type="range" min="0" max="100" [value]="photo().y ?? 30" (input)="changed.emit({ y: +$any($event.target).value })"></label>
    </div>
    <div class="f"><label for="alt-fr">Description en français, pour les lecteurs d’écran et Google</label><textarea id="alt-fr" class="input" rows="2" [value]="photo().alt.fr" (input)="changed.emit({ alt: { fr: $any($event.target).value, en: photo().alt.en } })"></textarea></div>
    <div class="f"><label for="alt-en">Description en anglais</label><textarea id="alt-en" class="input" rows="2" [value]="photo().alt.en" (input)="changed.emit({ alt: { fr: photo().alt.fr, en: $any($event.target).value } })"></textarea></div>
    @if (!photo().alt.fr) { <p class="warn">Décrivez la photo en une phrase : les personnes aveugles en ont besoin.</p> }
  `,
  styleUrl: './panel.css',
  styles: '[role=group] label { font-weight: 400; display: grid; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoFields {
  readonly photo = input.required<Photo>();
  readonly changed = output<Partial<Photo>>();
}
