/**
 * Contrôles de forme communs aux formulaires du site (réservation, contact). L'API refait tous les
 * contrôles à l'envoi ; ceux-ci évitent seulement un aller-retour pour une faute évidente.
 */

/** Adresse e-mail : contrôle du template (l'API vérifie la forme exacte). */
export const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

/** Téléphone : motif de l'API (chiffres, espaces, points, tirets, « + » au début). */
export const PHONE_PATTERN = /^\+?[0-9][0-9 .-]{5,}$/;

/** Texte facultatif : null s'il est vide (l'API enregistre alors « non précisé »). */
export function optionalText(value: string): string | null {
  const text = value.trim();
  return text ? text : null;
}
