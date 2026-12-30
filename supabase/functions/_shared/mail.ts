import type { Lang } from './registration.ts';

export interface Mail { to: string; replyTo?: string; subject: string; text: string }
export interface MailInput { lang: Lang; name: string; email: string; planName: string; price: string; practiceInfo: string; address: string; termsText: string }

/** Texte sans mise en forme. */
export const plain = (html: string) => html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

/** Confirmation pour la personne inscrite. Aucune réponse de santé n'y figure. */
export function confirmationMail(m: MailInput, replyTo: string): Mail {
  const info = m.practiceInfo.trim();
  const text = m.lang === 'fr'
    ? [`Ia ora na ${m.name},`, `Votre inscription est bien reçue. Forfait choisi : ${plain(m.planName)}, ${m.price} taxes comprises.`,
      info || `Adresse des cours : ${plain(m.address)}. Nous vous écrirons bientôt pour vous donner le jour et l’heure.`,
      `Conditions acceptées : ${plain(m.termsText)}`, 'Si votre état de santé change, prévenez l’instructeur avant le cours.', 'Māuruuru roa,\n‘Ori Tahiti Tāne Montréal']
    : [`Ia ora na ${m.name},`, `We have received your registration. Plan chosen: ${plain(m.planName)}, ${m.price} taxes included.`,
      info || `Class address: ${plain(m.address)}. We will write to you soon with the day and time.`,
      `Terms accepted: ${plain(m.termsText)}`, 'If your health changes, tell the instructor before class.', 'Māuruuru roa,\n‘Ori Tahiti Tāne Montréal'];
  return { to: m.email, ...(replyTo ? { replyTo } : {}), subject: m.lang === 'fr' ? 'Votre inscription à ‘Ori Tahiti Tāne Montréal' : 'Your registration with ‘Ori Tahiti Tāne Montréal', text: text.join('\n\n') };
}

/** Avis pour l'équipe : juste de quoi savoir qu'une fiche attend sur le site. */
export function noticeMail(m: MailInput, to: string, siteUrl: string, last = false): Mail {
  return { to, subject: `Nouvelle inscription : ${m.name}`, text: `${m.name} vient de s’inscrire. Forfait : ${plain(m.planName)}.\n\nLe questionnaire de santé se lit sur le site, dans le mode édition, bouton « Inscriptions » :\n${siteUrl}${last ? '\n\nC’est le dernier avis pour aujourd’hui : il y a déjà beaucoup d’inscriptions. Les suivantes se voient seulement sur le site.' : ''}` };
}
