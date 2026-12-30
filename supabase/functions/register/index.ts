// Reçoit une inscription : vérifie, enregistre, puis envoie les courriels.
import { allowedOrigins, content, db, mailSettings, must, send, serve, serverKey, siteUrl } from '../_shared/server.ts';
import { type Deps, handle } from './handler.ts';

// L'adresse IP n'est jamais gardée telle quelle : on l'empreinte avec la clé du serveur
const hash = async (ip: string) => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(serverKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ip)))].map(b => b.toString(16).padStart(2, '0')).join('');
};

const deps: Deps = {
  allowedOrigins, siteUrl, content, mailSettings, send,
  allow: async ip => must(await db.rpc('allow_registration', { p_ip_hash: await hash(ip) })) as boolean,
  insert: async row => must(await db.from('registrations').upsert(row, { onConflict: 'id', ignoreDuplicates: true }).select('id')).length === 1,
  recent: async email => {
    const since = new Date(Date.now() - 864e5).toISOString();
    const count = async (same: boolean) => { const q = db.from('registrations').select('id', { count: 'exact', head: true }).gte('created_at', since); const { count: n, error } = await (same ? q.eq('email', email) : q); if (error || n === null) throw new Error(error?.message ?? 'vide'); return n; };
    const [total, same] = await Promise.all([count(false), count(true)]);
    return { total, same };
  },
  mailStatus: async id => must(await db.from('registrations').select('mail_status').eq('id', id).single()).mail_status as string,
  setMailStatus: async (id, status) => { must(await db.from('registrations').update({ mail_status: status }).eq('id', id).select('id')); },
};
serve('inscription', req => handle(req, deps));
