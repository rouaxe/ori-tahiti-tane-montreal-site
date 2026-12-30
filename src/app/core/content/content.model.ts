import type { Plan } from '@shared/defaults';
import type { Localized } from '@shared/registration';
export type { Plan } from '@shared/defaults';
export type { Lang, Localized } from '@shared/registration';

export interface TextEntry extends Localized {
  /** Taille en pourcentage de la taille prévue par le design. */
  size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
}
export interface Credit { name: string; url: string }
export interface Photo {
  src: string;
  alt: Localized;
  /** Cadrage, en pourcentage. */
  x?: number;
  y?: number;
  credit?: Credit;
}
export interface GalleryPhoto extends Photo { caption: Localized }
export interface NewsItem { id: string; title: Localized; text: Localized; photo?: Photo }
export type SectionId = 'hero' | 'esprit' | 'raatira' | 'galerie' | 'nouvelles' | 'forfaits' | 'conditions' | 'inscription';

export interface SiteContent {
  texts: Record<string, TextEntry>;
  photos: Record<string, Photo>;
  gallery: GalleryPhoto[];
  plans: Plan[];
  news: NewsItem[];
  hidden: SectionId[];
}
/** Ce que l'équipe a modifié. Le reste vient du contenu d'origine. */
export type ContentPatch = Partial<SiteContent>;

export function mergeContent(base: SiteContent, patch: ContentPatch): SiteContent {
  return {
    texts: { ...base.texts, ...patch.texts },
    photos: { ...base.photos, ...patch.photos },
    gallery: patch.gallery ?? base.gallery,
    plans: patch.plans ?? base.plans,
    news: patch.news ?? base.news,
    hidden: patch.hidden ?? base.hidden,
  };
}

/** Écarte ce qui n'a pas la forme attendue, pour qu'une donnée abîmée ne casse jamais la page. */
export function readPatch(raw: unknown): ContentPatch {
  if (typeof raw !== 'object' || raw === null) return {};
  const r = raw as Record<string, unknown>;
  const out: ContentPatch = {};
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  const isLoc = (v: unknown): v is Localized => isObj(v) && typeof v['fr'] === 'string' && typeof v['en'] === 'string';
  const isPhoto = (v: unknown): v is Photo => isObj(v) && typeof v['src'] === 'string' && isLoc(v['alt']);
  const pick = <T>(v: unknown, ok: (x: unknown) => boolean) => Object.fromEntries(Object.entries(isObj(v) ? v : {}).filter(([, x]) => ok(x))) as Record<string, T>;
  if (isObj(r['texts'])) out.texts = pick<TextEntry>(r['texts'], isLoc);
  if (isObj(r['photos'])) out.photos = pick<Photo>(r['photos'], isPhoto);
  if (Array.isArray(r['gallery'])) out.gallery = r['gallery'].filter(g => isPhoto(g) && isLoc((g as GalleryPhoto).caption));
  if (Array.isArray(r['plans'])) out.plans = r['plans'].filter(p => isObj(p) && typeof p['id'] === 'string' && typeof p['price'] === 'number' && isLoc(p['name']) && isLoc(p['unit']) && isLoc(p['description'])) as unknown as Plan[];
  if (Array.isArray(r['news'])) out.news = r['news'].filter(n => isObj(n) && typeof n['id'] === 'string' && isLoc(n['title']) && isLoc(n['text']) && (n['photo'] === undefined || isPhoto(n['photo']))) as unknown as NewsItem[];
  if (Array.isArray(r['hidden'])) out.hidden = r['hidden'].filter(h => typeof h === 'string') as SectionId[];
  return out;
}

/** 50 devient « 50 $ » en français et « $50 » en anglais. */
export function formatPrice(price: number, lang: 'fr' | 'en'): string {
  const n = Number.isInteger(price) ? String(price) : price.toFixed(2);
  return lang === 'fr' ? `${n.replace('.', ',')}\u00a0$` : `$${n}`;
}
