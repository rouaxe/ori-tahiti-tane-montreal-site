// Un membre connecté choisit son prochain forfait.
import { allowedOrigins, content, db, mailSettings, must, send, serve, siteUrl } from '../_shared/server.ts';
import { type Deps, handle } from './handler.ts';

const deps: Deps = {
  allowedOrigins, siteUrl, content, mailSettings, send,
  user: async token => (token ? ((await db.auth.getUser(token)).data.user?.id ?? '') : ''),
  choose: async (user, registration, p) => {
    const { data, error } = await db.rpc('choose_plan', { p_user: user, p_registration: registration, p_plan_id: p.id, p_plan_name: p.name, p_price: p.price, p_sessions: p.sessions, p_months: p.months });
    if (error) throw new Error(error.message);
    return data ? { period: data as string, name: must(await db.from('registrations').select('name').eq('id', registration).single()).name as string } : null;
  },
};
serve('compte', req => handle(req, deps));
