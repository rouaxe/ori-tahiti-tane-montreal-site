import { type AuthError, type SupabaseClient, createClient } from '@supabase/supabase-js';
import type { UiKey } from '../i18n/ui-strings';
import { type Account, type Checkout, MemberBackend, MemberError } from './backend';
import { MEMBER_KEY } from './http.backend';

/** Traduit une erreur du serveur en message clair. Rien ne dit si un courriel a déjà un compte. */
const check = (error: AuthError | null, refused: UiKey) => {
  if (!error) return;
  throw new MemberError(error.status === 429 ? 'accBusy' : error.code === 'weak_password' ? 'accWeak' : error.code === 'same_password' ? 'accSame' : error.status && error.status < 500 ? refused : 'accNetwork');
};

export class SupabaseMember extends MemberBackend {
  private readonly db: SupabaseClient;
  constructor(private readonly url: string, private readonly key: string, private readonly site: string) {
    super();
    // Séparée de la session de l'équipe : être connecté comme membre n'ouvre jamais le mode édition
    this.db = createClient(url, key, { auth: { storageKey: MEMBER_KEY, flowType: 'pkce' } });
  }

  async googleReady(): Promise<boolean> {
    try { return ((await (await fetch(`${this.url}/auth/v1/settings`, { headers: { apikey: this.key } })).json()) as { external?: { google?: boolean } }).external?.google === true; } catch { return false; }
  }
  async signInWithGoogle(): Promise<boolean> {
    check((await this.db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${this.site}?compte` } })).error, 'accNetwork');
    return false;
  }
  async signIn(email: string, password: string): Promise<void> { check((await this.db.auth.signInWithPassword({ email, password })).error, 'accWrong'); }
  async signUp(email: string, password: string): Promise<void> { check((await this.db.auth.signUp({ email, password })).error, 'accNetwork'); }
  async requestReset(email: string): Promise<void> { check((await this.db.auth.resetPasswordForEmail(email)).error, 'accNetwork'); }
  async requestEmail(email: string): Promise<void> { check((await this.db.auth.updateUser({ email })).error, 'errEmail'); }
  async verify(type: 'signup' | 'recovery' | 'email_change', email: string, token: string): Promise<void> { check((await this.db.auth.verifyOtp({ email, token, type })).error, 'accCode'); }
  async changePassword(password: string, current?: string): Promise<void> {
    check((await this.db.auth.updateUser({ password, ...(current === undefined ? {} : { current_password: current }) })).error, current === undefined ? 'accNetwork' : 'accWrong');
  }
  async signOut(): Promise<void> { await this.db.auth.signOut({ scope: 'local' }); }

  async account(): Promise<Account> {
    // Attend aussi la fin du retour de Google
    const { data: s, error: e } = await this.db.auth.getSession();
    if (!s.session) throw new MemberError(e?.name === 'AuthRetryableFetchError' ? 'accNetwork' : 'accSession');
    const { data, error, status } = await this.db.rpc('my_account');
    if (error) throw new MemberError(status === 401 || status === 403 ? 'accSession' : 'accNetwork');
    return data as Account;
  }
  async choose(personId: string, planId: string): Promise<Checkout> {
    const token = (await this.db.auth.getSession()).data.session?.access_token;
    if (!token) throw new MemberError('accSession');
    let r: Response;
    try {
      r = await fetch(`${this.url}/functions/v1/member?forceFunctionRegion=ca-central-1`, { method: 'POST', headers: { apikey: this.key, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ registrationId: personId, planId }) });
    } catch { throw new MemberError('accNetwork'); }
    if (!r.ok) throw new MemberError(r.status === 401 ? 'accSession' : r.status === 409 ? 'accRunning' : 'accNetwork');
    const { url } = (await r.json()) as { url: string | null };
    return url ? { kind: 'stripe', url } : { kind: 'later' };
  }
  async payTrial(): Promise<void> { throw new MemberError('accNetwork'); }
}
