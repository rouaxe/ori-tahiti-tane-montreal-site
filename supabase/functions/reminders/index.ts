// Rappels de paiement et de séances, une fois par jour.
import { db, mailSettings, must, send, serve, siteUrl } from '../_shared/server.ts';
import { handle } from './handler.ts';

serve('rappels', req => handle(req, {
  siteUrl, mailSettings, send,
  allowed: async key => key.length > 20 && (must(await db.rpc('is_cron_key', { k: key })) as boolean),
  due: async () => must(await db.rpc('due_periods')),
  reminded: async id => { must(await db.from('periods').update({ reminded_at: new Date().toISOString() }).eq('id', id).select('id')); },
}));
