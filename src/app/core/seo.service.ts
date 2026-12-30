import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { TEAM_EMAIL } from '@shared/defaults';
import { plain } from '@shared/mail';
import type { Lang } from '@shared/registration';
import { SITE_CONFIG } from '../../config/site.config';
import { ContentStore } from './content/content.store';
import { LangService } from './i18n/lang.service';

const TEXT: Record<Lang, { title: string; description: string }> = {
  fr: { title: '‘Ori Tahiti Tāne Montréal | Danse tahitienne pour hommes', description: 'Collectif masculin de danse traditionnelle tahitienne à Montréal : pā‘oti, lance et percussions. Un cours par semaine, tous niveaux. Séance découverte et forfaits.' },
  en: { title: '‘Ori Tahiti Tāne Montréal | Tahitian dance for men', description: 'Men’s collective of traditional Tahitian dance in Montréal: pā‘oti, spear and drums. One class a week, all levels. Trial class and plans.' },
};

/** Titre, description, liens entre les langues et données structurées, écrits dans le HTML dès la mise en ligne. */
@Injectable({ providedIn: 'root' })
export class SeoService {
  constructor() {
    const lang = inject(LangService), store = inject(ContentStore), title = inject(Title), meta = inject(Meta), doc = inject(DOCUMENT);
    const url = (l: Lang) => SITE_CONFIG.siteUrl + (l === 'en' ? 'en/' : '');
    const link = (rel: string, href: string, hreflang?: string) => {
      const sel = `link[rel=${rel}]${hreflang ? `[hreflang="${hreflang}"]` : ''}`;
      const el = doc.head.querySelector(sel) ?? doc.head.appendChild(doc.createElement('link'));
      el.setAttribute('rel', rel); el.setAttribute('href', href);
      if (hreflang) el.setAttribute('hreflang', hreflang);
    };
    effect(() => {
      const l = lang.lang(), t = TEXT[l];
      // Titre de l'onglet demandé par le collectif ; le titre détaillé sert aux partages
      title.setTitle('Ori Tahiti Tane Montréal');
      meta.updateTag({ name: 'description', content: t.description });
      const og = { type: 'website', site_name: '‘Ori Tahiti Tāne Montréal', title: t.title, description: t.description, url: url(l), image: SITE_CONFIG.siteUrl + 'icons/image-de-partage.png', 'image:width': '1200', 'image:height': '630', locale: l === 'fr' ? 'fr_CA' : 'en_CA', 'locale:alternate': l === 'fr' ? 'en_CA' : 'fr_CA' };
      for (const [k, v] of Object.entries(og)) meta.updateTag({ property: `og:${k}`, content: v });
      meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
      if (SITE_CONFIG.demo) meta.updateTag({ name: 'robots', content: 'noindex' });
      link('canonical', url(l));
      link('alternate', url('fr'), 'fr-CA'); link('alternate', url('en'), 'en-CA'); link('alternate', url('fr'), 'x-default');

      const data = {
        '@context': 'https://schema.org', '@type': 'DanceGroup', '@id': SITE_CONFIG.siteUrl + '#groupe', name: '‘Ori Tahiti Tāne Montréal', alternateName: 'Ori Tahiti Tane Montreal',
        url: url(l), logo: SITE_CONFIG.siteUrl + 'icons/icon-512.png', image: SITE_CONFIG.siteUrl + 'icons/image-de-partage.png', description: t.description, inLanguage: l,
        genre: '‘Ori Tahiti', areaServed: { '@type': 'City', name: 'Montréal' }, email: TEAM_EMAIL, location: { '@type': 'Place', address: plain(store.content().texts['pied.adresse'][l]) },
        makesOffer: store.content().plans.map(p => ({ '@type': 'Offer', name: p.name[l], description: p.description[l], price: p.price, priceCurrency: 'CAD', url: `${url(l)}#forfaits` })),
      };
      let script = doc.getElementById('ld');
      if (!script) { script = doc.createElement('script'); script.id = 'ld'; script.setAttribute('type', 'application/ld+json'); doc.head.appendChild(script); }
      script.textContent = JSON.stringify(data).replace(/</g, '\\u003c');
    });
  }
}
