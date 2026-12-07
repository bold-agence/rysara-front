import { Language } from '../localized-text.model';

/** Sujet d'un message : séjour, événement, restaurant, autre. */
export type MessageSubject = 'STAY' | 'EVENT' | 'RESTAURANT' | 'OTHER';

/** Message du formulaire « Contact » (POST /api/messages). */
export interface ContactMessage {
  readonly fullName: string;
  readonly email: string;
  /** Facultatif : absent, null ou "" = pas de téléphone. */
  readonly phone?: string | null;
  readonly subject: MessageSubject;
  readonly body: string;
  /** Langue de la page : celle de la réponse préremplie. */
  readonly language?: Language;
  /** Champ piège invisible du formulaire (rempli = robot). */
  readonly website?: string;
}

/** Réponse à un message : toujours `{ received: true }` (201). */
export interface MessageReceipt {
  readonly received: true;
}
