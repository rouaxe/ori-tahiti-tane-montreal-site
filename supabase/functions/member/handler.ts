import { DEFAULT_PLANS, type Plan, planTerms } from '../_shared/defaults.ts';
import { choiceMail, type Mail } from '../_shared/mail.ts';
import { formatPrice, isLocalized } from '../_shared/registration.ts';

export interface Deps {
  allowedOrigins: string[];
  siteUrl: string;
  /** Le membre connecté, d'après son jeton. Vide si le jeton est faux ou expiré. */
  user(token: string): Promise<string>;
  content(): Promise<Record<string, unknown>>;
  /** Vide si l'inscription n'est pas à ce membre, ou si son forfait est encore en cours. */
  choose(user: string, registrationId: string, plan: { id: string; name: string; price: number; sessions: number; months: number }): Promise<{ period: string; name: string } | null>;
  mailSettings(): Promise<{ notify_email: string }>;
  send(mail: Mail): Promise<void>;
}

/** Un membre choisit son prochain forfait. Stripe se branchera ici : la réponse portera alors l'adresse de paiement. */
export async function handle(req: Request, d: Deps): Promise<Response> {
  const origin = req.headers.get('origin') ?? '', known = d.allowedOrigins.includes(origin);
  const headers: Record<string, string> = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin', ...(known ? { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'apikey, authorization, content-type, x-client-info', 'access-control-allow-methods': 'POST' } : {}) };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { status: known ? 204 : 403, headers });
  if (req.method !== 'POST') return reply(405, { error: 'method' });
  if (!known) return reply(403, { error: 'origin' });
  const user = await d.user(/^Bearer (.+)$/.exec(req.headers.get('authorization') ?? '')?.[1] ?? '');
  if (!user) return reply(401, { error: 'session' });

  const raw = await req.text();
  let input: { registrationId?: unknown; planId?: unknown } | null = null;
  try { input = raw.length < 1000 ? JSON.parse(raw) : null; } catch { /* refusé juste après */ }
  if (!/^[0-9a-f-]{36}$/i.test(String(input?.registrationId ?? ''))) return reply(400, { error: 'fields' });
  const content = await d.content();
  const plan = ((Array.isArray(content['plans']) ? content['plans'] : DEFAULT_PLANS) as Plan[]).find(p => p.id === input?.planId);
  if (!plan || !isLocalized(plan.name) || typeof plan.price !== 'number') return reply(400, { error: 'fields' });

  const made = await d.choose(user, String(input?.registrationId), { id: plan.id, name: plan.name.fr, price: plan.price, ...planTerms(plan) });
  if (!made) return reply(409, { error: 'running' });
  // Le choix est noté : un courriel en panne ne l'annule pas
  try { const to = (await d.mailSettings()).notify_email; if (to) await d.send(choiceMail(made.name, plan.name.fr, formatPrice(plan.price, 'fr'), to, d.siteUrl)); } catch (e) { console.error('avis de choix :', e instanceof Error ? e.message : 'erreur'); }
  return reply(200, { ok: true, url: null });
}
