import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { framing } from '../../core/content/content.model';
import { ContentStore } from '../../core/content/content.store';
import { LangService } from '../../core/i18n/lang.service';
import { EditableText } from '../atoms/editable-text';
import { Reveal } from '../atoms/reveal';

/** Textes et images ajoutés par l'équipe : spectacles, stages, annonces. */
@Component({
   
  selector: 'section[appNews]',
  imports: [EditableText, Reveal],
  template: `
    <div class="wrap">
      <div class="head" appReveal><h2><span appText="nouvelles.title"></span></h2></div>
      @for (n of store.content().news; track n.id) {
        <article [class.plain]="!n.photo" appReveal [attr.data-edit]="store.editing() ? 'news:' + n.id : null" [attr.tabindex]="store.editing() ? 0 : null">
          @if (n.photo; as p) { <img [src]="p.src" [alt]="lang.pick(p.alt)" [style.object-position]="framing(p)" loading="lazy" decoding="async"> }
          <div><h3 [innerHTML]="lang.pick(n.title)"></h3><p [innerHTML]="lang.pick(n.text)"></p></div>
        </article>
      } @empty { <p>Rien pour l’instant. Cliquez sur « Section : Nouvelles » pour ajouter un texte ou une image. Les visiteurs ne voient pas cette section tant qu’elle est vide.</p> }
    </div>
    <ng-content />
  `,
  styles: `
    :host { border-top: 6px solid var(--ink); }
    article { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: clamp(20px, 4vw, 56px); align-items: center; padding: 28px 0; border-top: 3px solid var(--ink); }
    article.plain { grid-template-columns: 1fr; }
    img { width: 100%; height: clamp(240px, 30vw, 380px); object-fit: cover; }
    h3 { font-size: clamp(28px, 3.4vw, 44px); margin-bottom: 10px; }
    p { max-width: 65ch; font-size: 18px; overflow-wrap: anywhere; }
    @media (max-width: 700px) { article { grid-template-columns: 1fr; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class News {
  protected readonly store = inject(ContentStore);
  protected readonly framing = framing;
  protected readonly lang = inject(LangService);
}
