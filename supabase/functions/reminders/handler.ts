import { type Due, dueDigest, dueMail, type Mail } from '../_shared/mail.ts';
import { formatPrice } from '../_shared/registration.ts';

export interface Deps {
  siteUrl: string;
  allowed(key: string): Promise<boolean>;
  due(): Promise<(Omit<Due, 'price'> & { id: string; price: number })[]>;
  mailSettings(): Promise<{ notify_email: string }>;
  send(mail: Mail): Promise<void>;
  reminded(id: string): Promise<void>;
}

/** Appelée chaque matin par la base : rappelle une seule fois chaque période à payer ou à renouveler, puis résume à l'équipe. */
export async function handle(req: Request, d: Deps): Promise<Response> {
  if (!(await d.allowed(req.headers.get('x-cron-key') ?? ''))) return new Response('{"error":"key"}', { status: 403 });
  const to = (await d.mailSettings()).notify_email, sent: Due[] = [];
  for (const row of await d.due()) {
    const due = { ...row, price: formatPrice(row.price, row.lang) };
    try { await d.send(dueMail(due, to, `${d.siteUrl}?compte`)); await d.reminded(row.id); sent.push(due); }
    catch (e) { console.error('rappel non envoyé :', e instanceof Error ? e.message : 'erreur'); }
  }
  if (sent.length && to) await d.send(dueDigest(sent, to, d.siteUrl));
  return new Response(JSON.stringify({ sent: sent.length }), { headers: { 'content-type': 'application/json' } });
}
