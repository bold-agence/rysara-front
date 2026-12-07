/** Texte en français et en anglais, tel que l'API le renvoie (`{ fr, en }`). */
export interface LocalizedText {
  readonly fr: string;
  readonly en: string;
}

/** Langue d'une demande (réservation, message) : celle des e-mails envoyés au client. */
export type Language = 'fr' | 'en';
