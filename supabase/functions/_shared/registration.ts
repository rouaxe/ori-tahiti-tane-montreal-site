/**
 * Règles de l'inscription, partagées par le site (Angular) et le serveur (Supabase).
 * Le site s'en sert pour guider la personne ; le serveur revérifie tout.
 */
export type Lang = 'fr' | 'en';
export interface Localized { fr: string; en: string }
/** Le texte dans la langue voulue ; le français remplace une traduction vide. */
export const pick = (v: Localized, lang: Lang): string => (lang === 'en' && v.en ? v.en : v.fr);
export const isLocalized = (v: unknown): v is Localized => typeof v === 'object' && v !== null && typeof (v as Localized).fr === 'string' && typeof (v as Localized).en === 'string';
/** 50 devient « 50 $ » en français et « $50 » en anglais. */
export function formatPrice(price: number, lang: Lang): string {
  const n = Number.isInteger(price) ? String(price) : price.toFixed(2);
  return lang === 'fr' ? `${n.replace('.', ',')}\u00a0$` : `$${n}`;
}
export type Answer = 'oui' | 'non' | 'limites';

export interface Question extends Localized { id: string; section: 1 | 2 | 3 | 4; limited?: boolean }

/** Questionnaire de santé – Sport & Danse, textes fournis par le collectif. */
export const QUESTIONS: readonly Question[] = [
  { id: 'q1', section: 1, fr: 'Avez-vous un problème de santé qui pourrait affecter votre pratique sportive ou la danse ?', en: 'Do you have a health problem that could affect your sports practice or dancing?' },
  { id: 'q2', section: 1, fr: 'Avez-vous des problèmes cardiaques, respiratoires ou de circulation sanguine ?', en: 'Do you have heart, breathing or blood circulation problems?' },
  { id: 'q3', section: 1, fr: 'Avez-vous déjà eu des malaises, des étourdissements ou des pertes de connaissance pendant un effort ?', en: 'Have you ever felt faint, dizzy or lost consciousness during exertion?' },
  { id: 'q4', section: 1, fr: 'Prenez-vous des médicaments pouvant affecter votre activité physique ?', en: 'Do you take medication that could affect your physical activity?' },
  { id: 'q5', section: 2, fr: 'Avez-vous actuellement des douleurs ?', en: 'Are you currently in pain?' },
  { id: 'q6', section: 2, fr: 'Avez-vous déjà subi une blessure, une opération ou une fracture ?', en: 'Have you ever had an injury, surgery or a fracture?' },
  { id: 'q7', section: 2, fr: 'Avez-vous des problèmes au dos, aux genoux, aux chevilles, aux hanches ou aux épaules ?', en: 'Do you have problems with your back, knees, ankles, hips or shoulders?' },
  { id: 'q8', section: 3, fr: 'Pratiquez-vous déjà une activité physique régulièrement ?', en: 'Do you already exercise regularly?' },
  { id: 'q9', section: 3, fr: 'Avez-vous déjà pratiqué la danse ?', en: 'Have you danced before?' },
  { id: 'q10', section: 3, limited: true, fr: 'Êtes-vous à l’aise avec les exercices physiques, les sauts et les mouvements répétitifs ?', en: 'Are you comfortable with physical exercise, jumps and repetitive movements?' },
  { id: 'q11', section: 4, fr: 'Y a-t-il des mouvements ou exercices que vous devez éviter ?', en: 'Are there movements or exercises you must avoid?' },
  { id: 'q12', section: 4, fr: 'Avez-vous des allergies ou une condition particulière dont l’instructeur devrait être informé en cas d’urgence ?', en: 'Do you have allergies or a particular condition the instructor should know about in an emergency?' },
];

export interface Registration {
  /** Identifiant créé par le navigateur : un double envoi ne crée pas deux inscriptions. */
  id: string;
  lang: Lang;
  planId: string;
  name: string;
  birthDate: string;
  phone: string;
  email: string;
  answers: Record<string, Answer>;
  injuryDetails: string;
  otherDetails: string;
  accurate: boolean;
  terms: boolean;
  consent: boolean;
  signature: string;
  signedOn: string;
  /** Champ piège, invisible : seuls les robots le remplissent. */
  website?: string;
}

export const LIMITS = { name: 120, phone: 40, email: 254, details: 2000, signature: 120 } as const;

export const isEmail = (v: string): boolean => v.length <= LIMITS.email && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(v);
export const isPhone = (v: string): boolean => v.length <= LIMITS.phone && /^[\d\s()+.\-x]*$/i.test(v) && v.replace(/\D/g, '').length >= 10;
export const isIsoDate = (v: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
};
// Pas de retour à la ligne : le nom est repris dans l'objet d'un courriel
export const isName = (v: string): boolean => v.length >= 2 && v.length <= LIMITS.name && !/[\r\n<>]/.test(v);
export const isSigningDate = (v: string, now = new Date()): boolean => isIsoDate(v) && Math.abs(Date.parse(v) - now.getTime()) < 3 * 864e5;
export const isBirthDate = (v: string, now = new Date()): boolean => isIsoDate(v) && v >= '1900-01-01' && v < now.toISOString().slice(0, 10);
export const needsInjuryDetails = (a: Partial<Record<string, Answer>>): boolean => ['q5', 'q6', 'q7'].some(q => a[q] === 'oui');

const text = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim().length <= max ? v.trim() : null);

/** Vérifie un envoi venu du réseau. Renvoie l'inscription nettoyée, ou la liste des champs refusés. */
export function parseRegistration(input: unknown, now = new Date()): { ok: true; value: Registration } | { ok: false; fields: string[] } {
  const r = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const bad: string[] = [];
  const check = (field: string, ok: boolean) => { if (!ok) bad.push(field); };

  const id = text(r['id'], 36) ?? '';
  check('id', /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id));
  const lang: Lang = r['lang'] === 'en' ? 'en' : 'fr';
  const planId = text(r['planId'], 60) ?? '';
  check('planId', /^[a-z0-9-]+$/i.test(planId));
  const name = text(r['name'], LIMITS.name) ?? '';
  check('name', isName(name));
  const birthDate = text(r['birthDate'], 10) ?? '';
  check('birthDate', isBirthDate(birthDate, now));
  const phone = text(r['phone'], LIMITS.phone) ?? '';
  check('phone', isPhone(phone));
  const email = text(r['email'], LIMITS.email) ?? '';
  check('email', isEmail(email));

  const raw = (typeof r['answers'] === 'object' && r['answers'] !== null ? r['answers'] : {}) as Record<string, unknown>;
  const answers: Record<string, Answer> = {};
  for (const q of QUESTIONS) {
    const a = raw[q.id];
    if (a === 'oui' || a === 'non' || (a === 'limites' && q.limited)) answers[q.id] = a;
    else bad.push(q.id);
  }
  const injuryDetails = text(r['injuryDetails'] ?? '', LIMITS.details);
  check('injuryDetails', injuryDetails !== null && (!needsInjuryDetails(answers) || injuryDetails.length > 0));
  const otherDetails = text(r['otherDetails'] ?? '', LIMITS.details);
  check('otherDetails', otherDetails !== null);

  for (const k of ['accurate', 'terms', 'consent']) check(k, r[k] === true);
  const signature = text(r['signature'], LIMITS.signature) ?? '';
  check('signature', signature.length >= 2);
  const signedOn = text(r['signedOn'], 10) ?? '';
  check('signedOn', isSigningDate(signedOn, now));

  if (bad.length) return { ok: false, fields: bad };
  return {
    ok: true,
    value: { id: id.toLowerCase(), lang, planId, name, birthDate, phone, email, answers, injuryDetails: injuryDetails ?? '', otherDetails: otherDetails ?? '', accurate: true, terms: true, consent: true, signature, signedOn },
  };
}
