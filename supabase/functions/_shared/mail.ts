import type { Lang } from './registration.ts';

export interface Mail { to: string; replyTo?: string; subject: string; text: string }
export interface MailInput { lang: Lang; name: string; email: string; planName: string; price: string; practiceInfo: string; address: string; termsText: string; accountUrl: string }

/** Texte sans mise en forme. */
export const plain = (html: string) => html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();

/** Confirmation pour la personne inscrite. Aucune réponse de santé n'y figure. */
export function confirmationMail(m: MailInput, replyTo: string): Mail {
  const info = m.practiceInfo.trim();
  const text = m.lang === 'fr'
    ? [`Ia ora na ${m.name},`, `Votre inscription est bien reçue. Forfait choisi : ${plain(m.planName)}, ${m.price} taxes comprises.`,
      info || `Adresse des cours : ${plain(m.address)}. Nous vous écrirons bientôt pour vous donner le jour et l’heure.`,
      `Conditions acceptées : ${plain(m.termsText)}`, `Pour suivre vos séances et vos paiements, créez votre compte avec ce courriel : ${m.accountUrl}`, 'Si votre état de santé change, prévenez l’instructeur avant le cours.', 'Māuruuru roa,\n‘Ori Tahiti Tāne Montréal']
    : [`Ia ora na ${m.name},`, `We have received your registration. Plan chosen: ${plain(m.planName)}, ${m.price} taxes included.`,
      info || `Class address: ${plain(m.address)}. We will write to you soon with the day and time.`,
      `Terms accepted: ${plain(m.termsText)}`, `To follow your classes and payments, create your account with this email: ${m.accountUrl}`, 'If your health changes, tell the instructor before class.', 'Māuruuru roa,\n‘Ori Tahiti Tāne Montréal'];
  return { to: m.email, ...(replyTo ? { replyTo } : {}), subject: m.lang === 'fr' ? 'Votre inscription à ‘Ori Tahiti Tāne Montréal' : 'Your registration with ‘Ori Tahiti Tāne Montréal', text: text.join('\n\n') };
}

/** Avis pour l'équipe : juste de quoi savoir qu'une fiche attend sur le site. */
export function noticeMail(m: MailInput, to: string, siteUrl: string, last = false): Mail {
  return { to, subject: `Nouvelle inscription : ${m.name}`, text: `${m.name} vient de s’inscrire. Forfait : ${plain(m.planName)}.\n\nLe questionnaire de santé se lit sur le site, dans le mode édition, bouton « Inscriptions » :\n${siteUrl}${last ? '\n\nC’est le dernier avis pour aujourd’hui : il y a déjà beaucoup d’inscriptions. Les suivantes se voient seulement sur le site.' : ''}` };
}

export interface Due { name: string; email: string; lang: Lang; plan_name: string; price: string; reason: string }
const WHY: Record<string, Record<Lang, string>> = {
  'a-payer': { fr: 'n’est pas encore payé', en: 'has not been paid yet' },
  epuise: { fr: 'n’a plus de séance disponible', en: 'has no classes left' },
  termine: { fr: 'est arrivé à sa fin', en: 'has ended' },
};
/** Rappel à la personne : payer, ou reprendre des séances. */
export function dueMail(d: Due, replyTo: string, accountUrl: string): Mail {
  const text = d.lang === 'fr'
    ? [`Ia ora na ${d.name},`, `Votre forfait « ${d.plan_name} » (${d.price}) ${WHY[d.reason].fr}.`, `Pour ${d.reason === 'a-payer' ? 'le régler' : 'reprendre des séances'}, ouvrez votre compte : ${accountUrl}`, 'Si c’est déjà fait, ne tenez pas compte de ce message.', 'Māuruuru,\n‘Ori Tahiti Tāne Montréal']
    : [`Ia ora na ${d.name},`, `Your plan “${d.plan_name}” (${d.price}) ${WHY[d.reason].en}.`, `To ${d.reason === 'a-payer' ? 'pay for it' : 'get more classes'}, open your account: ${accountUrl}`, 'If you have already done so, please ignore this message.', 'Māuruuru,\n‘Ori Tahiti Tāne Montréal'];
  return { to: d.email, ...(replyTo ? { replyTo } : {}), subject: d.lang === 'fr' ? (d.reason === 'a-payer' ? 'Votre forfait est à payer' : 'Il est temps de reprendre des séances') : (d.reason === 'a-payer' ? 'Your plan is due' : 'Time to get more classes'), text: text.join('\n\n') };
}
/** Résumé pour l'équipe : qui n'a pas payé, qui n'a plus de séance. */
export function dueDigest(list: Due[], to: string, siteUrl: string): Mail {
  return { to, subject: `À suivre : ${list.length} forfait${list.length > 1 ? 's' : ''} à payer ou à renouveler`, text: `${list.map(d => `- ${d.name}, ${d.plan_name} : ${WHY[d.reason].fr}`).join('\n')}\n\nLe détail est sur le site, dans le mode édition, bouton « Paiements » :\n${siteUrl}` };
}
/** Avis à l'équipe quand un membre choisit un nouveau forfait dans son compte. */
export const choiceMail = (name: string, plan: string, price: string, to: string, siteUrl: string): Mail => ({ to, subject: `${name} choisit : ${plan}`, text: `${name} a choisi un nouveau forfait dans son compte : ${plan}, ${price}. Il est à payer.\n\nQuand c’est réglé, cochez « Payé » dans les inscriptions :\n${siteUrl}` });
