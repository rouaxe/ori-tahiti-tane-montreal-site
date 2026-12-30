import { ADDRESS, DEFAULT_PLANS, type Plan, planTerms, HEALTH_CONSENT as DEFAULT_CONSENT, TERMS as DEFAULT_TERMS } from '../_shared/defaults.ts';
import { confirmationMail, type Mail, noticeMail, plain } from '../_shared/mail.ts';
import { type Localized as Loc, QUESTIONS, formatPrice, isLocalized, parseRegistration, pick } from '../_shared/registration.ts';

/** Ce dont la fonction a besoin. Les essais automatiques fournissent des versions factices. */
export interface Deps {
  allowedOrigins: string[];
  siteUrl: string;
  allow(ip: string): Promise<boolean>;
  content(): Promise<Record<string, unknown>>;
  mailSettings(): Promise<{ notify_email: string; practice_fr: string; practice_en: string }>;
  /** Faux si cette inscription existait déjà. */
  insert(row: Record<string, unknown>): Promise<boolean>;
  /** Inscriptions des dernières 24 heures, celle-ci comprise : en tout, et pour ce courriel. */
  recent(email: string): Promise<{ total: number; same: number }>;
  mailStatus(id: string): Promise<string>;
  setMailStatus(id: string, status: 'envoye' | 'echec'): Promise<void>;
  send(mail: Mail): Promise<void>;
}

/** Contre un robot obstiné : au-delà, les fiches restent sur le site mais n'envoient plus de courriel ce jour-là. */
const MAX_NOTICES = 20;
const MAX_SAME = 3;

export async function handle(req: Request, d: Deps): Promise<Response> {
  const origin = req.headers.get('origin') ?? '';
  const known = d.allowedOrigins.includes(origin);
  const headers: Record<string, string> = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin', ...(known ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'apikey, content-type', 'access-control-allow-methods': 'POST' } : {}) };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });

  if (req.method === 'OPTIONS') return new Response(null, { status: known ? 204 : 403, headers });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  if (!known) return reply(403, { error: 'origin' });

  const body = await req.text();
  if (body.length > 20_000) return reply(413, { error: 'size' });
  let input: unknown;
  try { input = JSON.parse(body); } catch { return reply(400, { error: 'json' }); }
  // Robot pris au piège : on répond comme si tout allait bien, sans rien garder
  if ((input as { website?: unknown } | null)?.website) return reply(200, { ok: true, mailed: true });

  const parsed = parseRegistration(input);
  if (!parsed.ok) return reply(400, { error: 'fields', fields: parsed.fields });
  const r = parsed.value;

  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'inconnue';
  if (!(await d.allow(ip))) return reply(429, { error: 'busy' });

  // Le prix et les textes viennent du serveur, jamais du navigateur : la fiche garde ce qui était affiché ce jour-là
  const content = await d.content();
  const texts = (content['texts'] ?? {}) as Record<string, unknown>;
  const wording = (key: string, fallback: Loc) => { const t = texts[key]; return plain((isLocalized(t) && pick(t, r.lang)) || pick(fallback, r.lang)); };
  const plans = (Array.isArray(content['plans']) ? content['plans'] : DEFAULT_PLANS) as Pick<Plan, 'id' | 'name' | 'price' | 'sessions' | 'months'>[];
  const plan = plans.find(p => p.id === r.planId);
  if (!plan || !isLocalized(plan.name) || typeof plan.price !== 'number') return reply(400, { error: 'fields', fields: ['planId'] });
  const termsText = wording('inscription.terms', DEFAULT_TERMS);

  const span = planTerms(plan);
  const isNew = await d.insert({
    id: r.id, lang: r.lang, plan_id: plan.id, plan_name: plan.name.fr, plan_price: plan.price, plan_sessions: span.sessions, plan_months: span.months, name: r.name, birth_date: r.birthDate, phone: r.phone, email: r.email,
    answers: QUESTIONS.map(q => ({ id: q.id, question: wording(`inscription.${q.id}`, q), answer: r.answers[q.id] })),
    injury_details: r.injuryDetails, other_details: r.otherDetails, terms_text: termsText, consent_text: wording('inscription.consent', DEFAULT_CONSENT), signature: r.signature, signed_on: r.signedOn,
  });
  // Deuxième envoi de la même fiche (connexion coupée) : pas de deuxième courriel
  if (!isNew) return reply(200, { ok: true, mailed: (await d.mailStatus(r.id)) === 'envoye' });

  // À partir d'ici l'inscription est gardée : un courriel en panne ne doit pas la faire paraître perdue
  let mailed = false;
  try {
    const [s, recent] = await Promise.all([d.mailSettings(), d.recent(r.email)]);
    const m = { lang: r.lang, name: r.name, email: r.email, planName: pick(plan.name, r.lang), price: formatPrice(plan.price, r.lang), practiceInfo: pick({ fr: s.practice_fr, en: s.practice_en }, r.lang), address: wording('pied.adresse', ADDRESS), termsText, accountUrl: `${d.siteUrl}?compte` };
    // L'avis à l'équipe est tenté deux fois : sans lui, personne ne sait qu'une fiche attend
    const notice = async () => { const mail = noticeMail(m, s.notify_email, d.siteUrl, recent.total === MAX_NOTICES); await d.send(mail).catch(() => d.send(mail)); };
    const results = await Promise.allSettled([recent.same <= MAX_SAME ? d.send(confirmationMail(m, s.notify_email)) : Promise.reject(new Error('trop de confirmations pour ce courriel')), ...(s.notify_email && recent.total <= MAX_NOTICES ? [notice()] : [])]);
    mailed = results[0].status === 'fulfilled';
    for (const x of results) if (x.status === 'rejected') console.error('courriel non envoyé :', x.reason instanceof Error ? x.reason.message : 'erreur');
    await d.setMailStatus(r.id, mailed ? 'envoye' : 'echec');
  } catch (e) {
    console.error('suite de l’inscription :', e instanceof Error ? e.message : 'erreur');
  }
  return reply(200, { ok: true, mailed });
}
