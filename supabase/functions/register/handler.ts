import { ADDRESS, DEFAULT_PLANS, type Plan, HEALTH_CONSENT as DEFAULT_CONSENT, TERMS as DEFAULT_TERMS } from '../_shared/defaults.ts';
import { confirmationMail, type Mail, noticeMail } from '../_shared/mail.ts';
import { type Localized as Loc, QUESTIONS, parseRegistration } from '../_shared/registration.ts';

/** Ce dont la fonction a besoin. Les essais automatiques fournissent des versions factices. */
export interface Deps {
  allowedOrigins: string[];
  siteUrl: string;
  allow(ip: string): Promise<boolean>;
  content(): Promise<Record<string, unknown>>;
  mailSettings(): Promise<{ notify_email: string; practice_fr: string; practice_en: string }>;
  /** Faux si cette inscription existait déjà. */
  insert(row: Record<string, unknown>): Promise<boolean>;
  mailStatus(id: string): Promise<string>;
  setMailStatus(id: string, status: 'envoye' | 'echec'): Promise<void>;
  send(mail: Mail): Promise<void>;
}

const isLoc = (v: unknown): v is Loc => typeof v === 'object' && v !== null && typeof (v as Loc).fr === 'string' && typeof (v as Loc).en === 'string';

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
  const wording = (key: string, fallback: Loc) => { const t = texts[key]; return (isLoc(t) ? t : fallback)[r.lang] || fallback[r.lang]; };
  const plans = (Array.isArray(content['plans']) ? content['plans'] : DEFAULT_PLANS) as Pick<Plan, 'id' | 'name' | 'price'>[];
  const plan = plans.find(p => p.id === r.planId);
  if (!plan || !isLoc(plan.name) || typeof plan.price !== 'number') return reply(400, { error: 'fields', fields: ['planId'] });
  const termsText = wording('inscription.terms', DEFAULT_TERMS);

  const isNew = await d.insert({
    id: r.id, lang: r.lang, plan_id: plan.id, plan_name: plan.name.fr, plan_price: plan.price, name: r.name, birth_date: r.birthDate, phone: r.phone, email: r.email,
    answers: QUESTIONS.map(q => ({ id: q.id, question: wording(`inscription.${q.id}`, q), answer: r.answers[q.id] })),
    injury_details: r.injuryDetails, other_details: r.otherDetails, terms_text: termsText, consent_text: wording('inscription.consent', DEFAULT_CONSENT), signature: r.signature, signed_on: r.signedOn,
  });
  // Deuxième envoi de la même fiche (connexion coupée) : pas de deuxième courriel
  if (!isNew) return reply(200, { ok: true, mailed: (await d.mailStatus(r.id)) === 'envoye' });

  // À partir d'ici l'inscription est gardée : un courriel en panne ne doit pas la faire paraître perdue
  let mailed = false;
  try {
    const s = await d.mailSettings();
    const amount = Number.isInteger(plan.price) ? String(plan.price) : plan.price.toFixed(2);
    const m = { lang: r.lang, name: r.name, email: r.email, planName: plan.name[r.lang] || plan.name.fr, price: r.lang === 'fr' ? `${amount.replace('.', ',')} $` : `$${amount}`, practiceInfo: r.lang === 'fr' ? s.practice_fr : s.practice_en || s.practice_fr, address: wording('pied.adresse', ADDRESS), termsText };
    const results = await Promise.allSettled([d.send(confirmationMail(m, s.notify_email)), ...(s.notify_email ? [d.send(noticeMail(m, s.notify_email, d.siteUrl))] : [])]);
    mailed = results[0].status === 'fulfilled';
    for (const x of results) if (x.status === 'rejected') console.error('courriel non envoyé :', x.reason instanceof Error ? x.reason.message : 'erreur');
    await d.setMailStatus(r.id, mailed ? 'envoye' : 'echec');
  } catch (e) {
    console.error('suite de l’inscription :', e instanceof Error ? e.message : 'erreur');
  }
  return reply(200, { ok: true, mailed });
}
