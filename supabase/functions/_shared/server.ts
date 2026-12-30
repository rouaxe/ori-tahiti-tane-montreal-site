// Réglages communs aux fonctions : base de données, courriels, origines permises.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@7';
import { TEAM_EMAIL } from './defaults.ts';
import type { Mail } from './mail.ts';

// Seul SMTP_PASS est obligatoire ; les autres réglages ont une valeur par défaut, modifiable dans les secrets de la fonction
export const env = (k: string, or = '') => Deno.env.get(k) || or;
const secretKey = () => { try { return (JSON.parse(env('SUPABASE_SECRET_KEYS')) as Record<string, string>)['default']; } catch { return ''; } };
export const serverKey = secretKey() || env('SUPABASE_SERVICE_ROLE_KEY');
export const db = createClient(env('SUPABASE_URL'), serverKey, { auth: { persistSession: false } });
export const allowedOrigins = env('ALLOWED_ORIGINS', 'https://rouaxe.github.io').split(',').map(o => o.trim()).filter(Boolean);
export const siteUrl = env('SITE_URL', 'https://rouaxe.github.io/ori-tahiti-tane-montreal-site/');

export const must = <T>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error || r.data === null) throw new Error(r.error?.message ?? 'vide'); return r.data; };
export const content = async () => must(await db.from('site_content').select('data').eq('id', 1).single()).data as Record<string, unknown>;
export const mailSettings = async () => must(await db.from('mail_settings').select('notify_email, practice_fr, practice_en').eq('id', 1).single());

// Port 465 : Supabase bloque les ports 25 et 587
const smtpUser = env('SMTP_USER', TEAM_EMAIL);
const mailer = env('SMTP_PASS')
  ? nodemailer.createTransport({ host: env('SMTP_HOST', 'smtp.gmail.com'), port: 465, secure: true, auth: { user: smtpUser, pass: env('SMTP_PASS') }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 })
  : null;
export const send = async (m: Mail) => {
  if (!mailer) throw new Error('SMTP non configuré');
  await mailer.sendMail({ from: env('MAIL_FROM', `‘Ori Tahiti Tāne Montréal <${smtpUser}>`), to: m.to, replyTo: m.replyTo, subject: m.subject, text: m.text });
};

/** Répond toujours, même en cas de panne, et sans rien écrire de personnel dans les journaux. */
export const serve = (name: string, handle: (req: Request) => Promise<Response>) => Deno.serve(async req => {
  try {
    return await handle(req);
  } catch (e) {
    console.error(`${name} :`, e instanceof Error ? e.message : 'erreur');
    const origin = req.headers.get('origin') ?? '';
    return new Response('{"error":"server"}', { status: 500, headers: { 'content-type': 'application/json', ...(allowedOrigins.includes(origin) ? { 'access-control-allow-origin': origin } : {}) } });
  }
});
