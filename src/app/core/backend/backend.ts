import type { Answer, Lang, Localized, Registration } from '@shared/registration';
import type { ContentPatch } from '../content/content.model';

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
  status: Status; paid: boolean; mailStatus: 'envoye' | 'echec' | 'attente';
}
/** Ce que l'équipe peut changer dans une inscription. Les réponses de la personne restent telles quelles. */
export type RegistrationChange = Partial<Pick<RegistrationRow, 'status' | 'paid'>>;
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
  abstract updateRegistration(id: string, change: RegistrationChange): Promise<void>;
  abstract deleteRegistration(id: string): Promise<void>;
  abstract mailSettings(): Promise<MailSettings>;
  abstract saveMailSettings(s: MailSettings): Promise<void>;
}
