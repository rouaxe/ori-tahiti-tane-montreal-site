import { Injectable } from '@angular/core';
import type { Registration } from '@shared/registration';
import { SITE_CONFIG } from '../../../config/site.config';
import { type AdminBackend, Backend, RegisterError, type RegisterResult } from './backend';

/** Le site public parle au serveur avec fetch : la bibliothèque Supabase n'est chargée que pour l'équipe. */
@Injectable()
export class HttpBackend extends Backend {
  private readonly url = SITE_CONFIG.supabaseUrl;
  private readonly headers = { apikey: SITE_CONFIG.supabaseKey };
  readonly demo = false;
  readonly ready = !!(SITE_CONFIG.supabaseUrl && SITE_CONFIG.supabaseKey);

  async loadContent(): Promise<unknown> {
    if (!this.ready) return null;
    const r = await fetch(`${this.url}/rest/v1/site_content?select=data&id=eq.1`, { headers: this.headers });
    if (!r.ok) throw new Error(`content ${r.status}`);
    return ((await r.json()) as { data: unknown }[])[0]?.data ?? null;
  }

  async register(registration: Registration): Promise<RegisterResult> {
    let r: Response;
    try {
      // La fonction est appelée dans la région canadienne, là où sont gardées les données
      r = await fetch(`${this.url}/functions/v1/register?forceFunctionRegion=ca-central-1`, {
        method: 'POST',
        headers: { ...this.headers, 'content-type': 'application/json' },
        body: JSON.stringify(registration),
      });
    } catch {
      throw new RegisterError('network');
    }
    if (r.status === 429) throw new RegisterError('busy');
    if (r.status === 400) throw new RegisterError('fields');
    if (!r.ok) throw new RegisterError('network');
    return ((await r.json()) as { mailed: boolean }).mailed ? 'mailed' : 'saved';
  }

  async admin(): Promise<AdminBackend> {
    const { SupabaseAdmin } = await import('./supabase.admin');
    return new SupabaseAdmin(this.url, SITE_CONFIG.supabaseKey);
  }
}
