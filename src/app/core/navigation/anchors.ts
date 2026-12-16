/**
 * Ancres partagées entre pages. Les ancres ne sont pas traduites : mêmes identifiants en français
 * et en anglais (comme `histoire`, `faq`, `evenements`).
 */

/** Formulaire « Écrivez-nous » de la page Contact (liens « Demander un devis » : `?sujet=…#formulaire`). */
export const CONTACT_FORM_ANCHOR = 'formulaire';

/**
 * Attribut d'une ancre dont le premier champ reçoit le focus quand on arrive sur elle depuis une
 * autre page (au lieu du contenu de la page), sans défilement supplémentaire.
 */
export const ARRIVAL_FOCUS_ATTRIBUTE = 'data-arrival-focus';

/** Premier champ qu'un visiteur peut remplir (ni caché, ni hors du parcours au clavier, ni désactivé). */
const FIELD_SELECTOR = [
  'input:not([type="hidden"]):not([tabindex="-1"]):not(:disabled)',
  'select:not([tabindex="-1"]):not(:disabled)',
  'textarea:not([tabindex="-1"]):not(:disabled)',
].join(', ');

/** Champ à focaliser à l'arrivée sur l'ancre `id`, si elle le demande ; sinon null. */
export function arrivalField(id: string | null, root: Document = document): HTMLElement | null {
  if (!id) {
    return null;
  }
  const anchor = root.getElementById(id);
  if (!anchor?.hasAttribute(ARRIVAL_FOCUS_ATTRIBUTE)) {
    return null;
  }
  return anchor.querySelector<HTMLElement>(FIELD_SELECTOR);
}
