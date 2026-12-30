import type { Period } from '@shared/periods';
import type { Answer, Lang, Localized, Registration } from '@shared/registration';
import type { ContentPatch } from '../content/content.model';
import type { UiKey } from '../i18n/ui-strings';

export type RegisterResult = 'mailed' | 'saved' | 'demo';
export class RegisterError extends Error {
  constructor(readonly reason: 'busy' | 'fields' | 'network') { super(reason); }
}

/** Ce que le site public demande au serveur. */
export abstract class Backend {
  abstract readonly demo: boolean;
  /** Faux tant que le serveur n'est pas configuré : l'inscription est alors fermée. */
  abstract readonly ready: boolean;
  abstract loadContent(): Promise<unknown>;
  abstract register(r: Registration): Promise<RegisterResult>;
  /** Chargé seulement à l'ouverture du mode édition. */
  abstract admin(): Promise<AdminBackend>;
  /** Vrai si un membre est déjà connecté dans ce navigateur. */
  abstract hasMember(): boolean;
  /** Chargé seulement à l'ouverture du compte. */
  abstract member(): Promise<MemberBackend>;
}

export class MemberError extends Error { constructor(readonly key: UiKey) { super(key); } }
export interface Person { id: string; name: string; /** La période la plus récente en premier. */ periods: Period[] }
export interface Account { email: string; people: Person[] }
/** Après le choix d'un forfait : page Stripe, paiement au cours, ou paiement fictif de la version d'essai. */
export type Checkout = { kind: 'stripe'; url: string } | { kind: 'later' } | { kind: 'trial' };

/** Ce qu'un membre peut faire dans son compte. Les erreurs sont des MemberError. */
export abstract class MemberBackend {
  /** Faux tant que Google n'est pas réglé dans Supabase : le bouton reste caché. */
  abstract googleReady(): Promise<boolean>;
  /** Vrai si la personne est déjà entrée, faux si la page part chez Google. */
  abstract signInWithGoogle(): Promise<boolean>;
  abstract signIn(email: string, password: string): Promise<void>;
  abstract signUp(email: string, password: string): Promise<void>;
  abstract requestReset(email: string): Promise<void>;
  abstract requestEmail(email: string): Promise<void>;
  /** Le code à 6 chiffres reçu par courriel, dans les trois cas. */
  abstract verify(kind: 'signup' | 'recovery' | 'email_change', email: string, code: string): Promise<void>;
  /** « current » est inutile juste après une réinitialisation. */
  abstract changePassword(password: string, current?: string): Promise<void>;
  abstract signOut(): Promise<void>;
  abstract account(): Promise<Account>;
  abstract choose(personId: string, planId: string): Promise<Checkout>;
  /** Version d'essai seulement. */
  abstract payTrial(personId: string): Promise<void>;
}

export type SignInStep =
  | { step: 'done' }
  | { step: 'code' }
  /** Première connexion : on associe une application d'authentification. */
  | { step: 'enroll'; qr: string; secret: string };

export type Status = 'nouvelle' | 'confirmee' | 'archivee';
export interface RegistrationRow {
  id: string; createdAt: string; lang: Lang; planName: string; planPrice: number;
  name: string; birthDate: string; phone: string; email: string;
  answers: { id: string; question: string; answer: Answer }[];
  injuryDetails: string; otherDetails: string; signature: string; signedOn: string; termsText: string;
  status: Status; mailStatus: 'envoye' | 'echec' | 'attente';
  /** Forfaits successifs, le plus récent en premier. */
  periods: Period[];
}
export interface MemberRow { email: string; createdAt: string; lastSignIn: string | null; google: boolean; name: string | null }
export interface MailSettings { notifyEmail: string; practiceInfo: Localized }

export class AdminError extends Error {
  /** La session est finie : il faut se reconnecter, sans perdre le travail en cours. */
  constructor(message: string, readonly expired = false) { super(message); }
}

/** Ce que l'équipe peut faire, une fois connectée. Le serveur revérifie chaque droit. */
export abstract class AdminBackend {
  abstract readonly needsEmail: boolean;
  abstract signIn(email: string, password: string): Promise<SignInStep>;
  abstract verifyCode(code: string): Promise<void>;
  /** Envoie un code de réinitialisation, sans jamais dire si le compte existe. */
  abstract requestReset(email: string): Promise<void>;
  abstract verifyReset(email: string, code: string): Promise<SignInStep>;
  /** « current » est inutile juste après une réinitialisation. */
  abstract changePassword(password: string, current?: string): Promise<void>;
  abstract signOut(): Promise<void>;
  /** Lit la version la plus récente, celle que « saveContent » remplacera. */
  abstract loadContent(): Promise<unknown>;
  abstract saveContent(patch: ContentPatch): Promise<void>;
  abstract uploadPhoto(photo: Blob): Promise<string>;
  abstract listPhotos(): Promise<string[]>;
  abstract registrations(): Promise<RegistrationRow[]>;
  abstract setStatus(id: string, status: Status): Promise<void>;
  abstract setPaid(id: string, paid: boolean): Promise<void>;
  /** Présence d'aujourd'hui. */
  abstract setPresent(id: string, present: boolean): Promise<void>;
  /** Les comptes créés. L'équipe ne voit ni les mots de passe ni les codes. */
  abstract members(): Promise<MemberRow[]>;
  abstract deleteRegistration(id: string): Promise<void>;
  abstract mailSettings(): Promise<MailSettings>;
  abstract saveMailSettings(s: MailSettings): Promise<void>;
}
