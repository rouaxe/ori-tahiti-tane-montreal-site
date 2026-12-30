// Reçoit une inscription : vérifie, enregistre, puis envoie les courriels.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@7';
import { TEAM_EMAIL } from '../_shared/defaults.ts';
import { type Deps, handle } from './handler.ts';

// Seul SMTP_PASS est obligatoire ; les autres réglages ont une valeur par défaut, modifiable dans les secrets de la fonction
const env = (k: string, or = '') => Deno.env.get(k) || or;
const secretKey = () => { try { return (JSON.parse(env('SUPABASE_SECRET_KEYS')) as Record<string, string>)['default']; } catch { return ''; } };
const serverKey = secretKey() || env('SUPABASE_SERVICE_ROLE_KEY');
const db = createClient(env('SUPABASE_URL'), serverKey, { auth: { persistSession: false } });

// Port 465 : Supabase bloque les ports 25 et 587
const smtpUser = env('SMTP_USER', TEAM_EMAIL);
const mailer = env('SMTP_PASS')
  ? nodemailer.createTransport({ host: env('SMTP_HOST', 'smtp.gmail.com'), port: 465, secure: true, auth: { user: smtpUser, pass: env('SMTP_PASS') }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 })
  : null;

// L'adresse IP n'est jamais gardée telle quelle : on l'empreinte avec la clé du serveur
const hash = async (ip: string) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(serverKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ip)))].map(b => b.toString(16).padStart(2, '0')).join('');
};
const must = <T>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error || r.data === null) throw new Error(r.error?.message ?? 'vide'); return r.data; };

const deps: Deps = {
  allowedOrigins: env('ALLOWED_ORIGINS', 'https://rouaxe.github.io').split(',').map(o => o.trim()).filter(Boolean),
  siteUrl: env('SITE_URL', 'https://rouaxe.github.io/ori-tahiti-tane-montreal-site/'),
  allow: async ip => must(await db.rpc('allow_registration', { p_ip_hash: await hash(ip) })) as boolean,
  content: async () => must(await db.from('site_content').select('data').eq('id', 1).single()).data as Record<string, unknown>,
  mailSettings: async () => must(await db.from('mail_settings').select('notify_email, practice_fr, practice_en').eq('id', 1).single()),
  insert: async row => must(await db.from('registrations').upsert(row, { onConflict: 'id', ignoreDuplicates: true }).select('id')).length === 1,
  recent: async email => {
    const since = new Date(Date.now() - 864e5).toISOString();
    const count = async (same: boolean) => { const q = db.from('registrations').select('id', { count: 'exact', head: true }).gte('created_at', since); const { count: n, error } = await (same ? q.eq('email', email) : q); if (error || n === null) throw new Error(error?.message ?? 'vide'); return n; };
    const [total, same] = await Promise.all([count(false), count(true)]);
    return { total, same };
  },
  mailStatus: async id => must(await db.from('registrations').select('mail_status').eq('id', id).single()).mail_status as string,
  setMailStatus: async (id, status) => { must(await db.from('registrations').update({ mail_status: status }).eq('id', id).select('id')); },
  send: async m => { if (!mailer) throw new Error('SMTP non configuré'); await mailer.sendMail({ from: env('MAIL_FROM', `‘Ori Tahiti Tāne Montréal <${smtpUser}>`), to: m.to, replyTo: m.replyTo, subject: m.subject, text: m.text }); },
};

Deno.serve(async req => {
  try {
    return await handle(req, deps);
  } catch (e) {
    // Jamais le contenu de la fiche dans les journaux
    console.error('inscription :', e instanceof Error ? e.message : 'erreur');
    const origin = req.headers.get('origin') ?? '';
    return new Response('{"error":"server"}', { status: 500, headers: { 'content-type': 'application/json', ...(deps.allowedOrigins.includes(origin) ? { 'access-control-allow-origin': origin } : {}) } });
  }
});
