import { type SupabaseClient, createClient } from '@supabase/supabase-js';
import type { Period } from '@shared/periods';
import type { ContentPatch } from '../content/content.model';
import { AdminBackend, AdminError, type MailSettings, type MemberRow, type RegistrationRow, type SignInStep, type Status } from './backend';

const BUCKET = 'photos';
const fail = (message: string): never => { throw new AdminError(message); };

interface DbPeriod { id: string; created_at: string; plan_id: string; plan_name: string; price: number; sessions: number; starts_on: string; ends_on: string | null; paid_at: string | null; paid_by: Period['paidBy']; attendances: { held_on: string }[] }
const toPeriod = (p: DbPeriod): Period => ({ id: p.id, planId: p.plan_id, planName: p.plan_name, price: Number(p.price), sessions: p.sessions, startsOn: p.starts_on, endsOn: p.ends_on, paidAt: p.paid_at, paidBy: p.paid_by, attended: p.attendances.map(a => a.held_on).sort().reverse() });

export class SupabaseAdmin extends AdminBackend {
  readonly needsEmail = true;
  private readonly db: SupabaseClient;
  private factorId = '';
  /** Date de la version en cours de modification : on n'écrase jamais celle d'une autre personne. */
  private version = '';

  constructor(url: string, key: string) {
    super();
    // La session vit dans l'onglet : fermer l'onglet déconnecte
    this.db = createClient(url, key, { auth: { storage: sessionStorage, persistSession: true, detectSessionInUrl: false } });
  }

  async signIn(email: string, password: string): Promise<SignInStep> {
    const { error } = await this.db.auth.signInWithPassword({ email, password });
    if (error) fail(error.status === 429 ? 'Trop d’essais. Attendez quelques minutes.' : error.status === 400 ? 'Courriel ou mot de passe incorrect.' : 'Le serveur ne répond pas. Réessayez dans un moment.');
    // Un membre qui se trompe de porte n'a pas à associer son téléphone
    const { data: team, error: e1 } = await this.db.rpc('in_team');
    if (e1) fail('Le serveur ne répond pas. Réessayez dans un moment.');
    if (!team) { await this.signOut(); fail('Ce compte n’a pas accès au mode édition. Pour votre compte de membre, utilisez « Se connecter » en haut du site.'); }
    return this.secondStep();
  }

  /** Le code du téléphone est demandé dans tous les cas, même après une réinitialisation. */
  private async secondStep(): Promise<SignInStep> {
    const { data: factors, error: e2 } = await this.db.auth.mfa.listFactors();
    if (e2 || !factors) return fail('Le serveur ne répond pas. Réessayez dans un moment.');
    const verified = factors.totp[0];
    if (verified) { this.factorId = verified.id; return { step: 'code' }; }
    // Un essai précédent jamais terminé bloquerait la nouvelle association
    for (const f of factors.all.filter(f => f.status === 'unverified')) await this.db.auth.mfa.unenroll({ factorId: f.id });
    const { data, error: e3 } = await this.db.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Mode édition' });
    if (e3 || !data) return fail('L’association du téléphone n’a pas abouti. Réessayez.');
    this.factorId = data.id;
    return { step: 'enroll', qr: data.totp.qr_code, secret: data.totp.secret };
  }

  async verifyCode(code: string): Promise<void> {
    const { error } = await this.db.auth.mfa.challengeAndVerify({ factorId: this.factorId, code });
    if (error) fail(error.status === 429 ? 'Trop d’essais. Attendez quelques minutes.' : 'Code incorrect ou expiré. Essayez le code affiché maintenant.');
    const { data, error: e2 } = await this.db.rpc('is_admin');
    if (e2 || data !== true) { await this.signOut(); fail('Ce compte n’a pas accès au mode édition.'); }
  }

  async requestReset(email: string): Promise<void> {
    const { error } = await this.db.auth.resetPasswordForEmail(email);
    if (error) fail(error.status === 429 ? 'Un code vient déjà d’être envoyé. Attendez une minute avant d’en demander un autre.' : 'Le code n’a pas pu être envoyé. Réessayez dans un moment.');
  }

  async verifyReset(email: string, code: string): Promise<SignInStep> {
    const { error } = await this.db.auth.verifyOtp({ email, token: code, type: 'recovery' });
    if (error) fail(error.status === 429 ? 'Trop d’essais. Attendez quelques minutes.' : 'Code incorrect ou expiré. Vérifiez le dernier courriel reçu.');
    return this.secondStep();
  }

  async changePassword(password: string, current?: string): Promise<void> {
    const { error } = await this.db.auth.updateUser({ password, ...(current === undefined ? {} : { current_password: current }) });
    if (!error) return;
    if (error.code === 'same_password') fail('Choisissez un mot de passe différent de l’ancien.');
    if (error.code === 'weak_password') fail('Ce mot de passe est trop facile à deviner. Choisissez-en un plus long.');
    await this.explain(current === undefined ? 'Le mot de passe n’a pas été changé. Réessayez.' : 'Le mot de passe n’a pas été changé. Vérifiez le mot de passe actuel, puis réessayez.');
  }

  private async explain(message: string): Promise<never> {
    const { data, error } = await this.db.auth.getUser();
    // Une coupure de réseau n'est pas une fin de session
    throw data.user || error?.name === 'AuthRetryableFetchError' ? new AdminError(message) : new AdminError('Votre session est terminée. Reconnectez-vous pour enregistrer.', true);
  }

  async signOut(): Promise<void> { await this.db.auth.signOut({ scope: 'local' }); }

  async loadContent(): Promise<unknown> {
    const { data, error } = await this.db.from('site_content').select('data, updated_at').eq('id', 1).single();
    if (error || !data) return fail('Le contenu du site n’a pas pu être chargé. Réessayez.');
    this.version = data.updated_at;
    return data.data;
  }

  async saveContent(patch: ContentPatch): Promise<void> {
    // Aucune ligne changée : soit la session est finie, soit quelqu'un d'autre a enregistré entre-temps
    const { data, error } = await this.db.from('site_content').update({ data: patch }).eq('id', 1).eq('updated_at', this.version).select('updated_at');
    if (error) await this.explain('L’enregistrement n’a pas abouti. Vos changements sont toujours là : réessayez.');
    if (!data?.length) await this.explain('Une autre personne a modifié le site entre-temps. Notez vos changements, quittez sans enregistrer, puis revenez.');
    this.version = data?.[0].updated_at;
  }

  async uploadPhoto(photo: Blob): Promise<string> {
    const path = `${crypto.randomUUID()}.webp`;
    const { error } = await this.db.storage.from(BUCKET).upload(path, photo, { contentType: 'image/webp', cacheControl: '31536000' });
    if (error) await this.explain('La photo n’a pas pu être envoyée. Réessayez.');
    return this.db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  async listPhotos(): Promise<string[]> {
    const { data, error } = await this.db.storage.from(BUCKET).list('', { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });
    if (error) return fail('La bibliothèque n’a pas pu être chargée.');
    return (data ?? []).filter(f => f.name.endsWith('.webp')).map(f => this.db.storage.from(BUCKET).getPublicUrl(f.name).data.publicUrl);
  }

  async registrations(): Promise<RegistrationRow[]> {
    const { data, error } = await this.db.from('registrations').select('*, periods(*, attendances(held_on))').order('created_at', { ascending: false }).limit(1000);
    if (error || !data) return this.explain('Les inscriptions n’ont pas pu être chargées.');
    return data.map(r => ({
      id: r.id, createdAt: r.created_at, lang: r.lang, planName: r.plan_name, planPrice: Number(r.plan_price), name: r.name, birthDate: r.birth_date, phone: r.phone, email: r.email,
      answers: r.answers, injuryDetails: r.injury_details, otherDetails: r.other_details, signature: r.signature, signedOn: r.signed_on, termsText: r.terms_text, status: r.status, mailStatus: r.mail_status,
      periods: (r.periods as DbPeriod[]).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(toPeriod),
    }));
  }

  async setStatus(id: string, status: Status): Promise<void> {
    const { data, error } = await this.db.from('registrations').update({ status }).eq('id', id).select('id');
    if (error || !data?.length) fail('Le changement n’a pas été enregistré.');
  }

  async setPaid(id: string, paid: boolean): Promise<void> {
    const { error } = await this.db.rpc('set_paid', { p_registration: id, p_paid: paid });
    if (error) await this.explain(error.code === 'P0001' ? 'Ce paiement vient de Stripe : il s’annule dans Stripe, pas ici.' : 'Le paiement n’a pas été enregistré.');
  }

  async setPresent(id: string, present: boolean): Promise<void> {
    const { error } = await this.db.rpc('set_present', { p_registration: id, p_present: present });
    if (error) await this.explain('La présence n’a pas été enregistrée.');
  }

  async members(): Promise<MemberRow[]> {
    const { data, error } = await this.db.rpc('accounts');
    if (error || !data) return this.explain('Les comptes n’ont pas pu être chargés.');
    return (data as { email: string; created_at: string; last_sign_in_at: string | null; google: boolean; name: string | null }[]).map(m => ({ email: m.email, createdAt: m.created_at, lastSignIn: m.last_sign_in_at, google: m.google, name: m.name }));
  }

  async deleteRegistration(id: string): Promise<void> {
    const { data, error } = await this.db.from('registrations').delete().eq('id', id).select('id');
    if (error || !data?.length) fail('L’inscription n’a pas été supprimée.');
  }

  async mailSettings(): Promise<MailSettings> {
    const { data, error } = await this.db.from('mail_settings').select('notify_email, practice_fr, practice_en').eq('id', 1).single();
    if (error || !data) return fail('Les réglages n’ont pas pu être chargés.');
    return { notifyEmail: data.notify_email, practiceInfo: { fr: data.practice_fr, en: data.practice_en } };
  }

  async saveMailSettings(s: MailSettings): Promise<void> {
    const { data, error } = await this.db.from('mail_settings').update({ notify_email: s.notifyEmail, practice_fr: s.practiceInfo.fr, practice_en: s.practiceInfo.en }).eq('id', 1).select('id');
    if (error || !data?.length) await this.explain('Les réglages n’ont pas été enregistrés.');
  }
}
