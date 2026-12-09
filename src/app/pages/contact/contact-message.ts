/**
 * Formulaire de la page Contact (rysara.js : « Page Contact »), en fonctions pures : champs, sujets,
 * longueurs, contrôles avant l'envoi et message envoyé à l'API (POST /api/messages). L'API refait
 * tous les contrôles à l'envoi.
 */
import { EMAIL_PATTERN, PHONE_PATTERN, optionalText } from '../../core/forms/field-patterns';
import { Language } from '../../core/data/localized-text.model';
import { ContactMessage, MessageSubject } from '../../core/data/message/message.model';

/** Ce que le visiteur saisit ; jamais gardé dans le navigateur (ni sessionStorage ni localStorage). */
export interface ContactDraft {
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
  /** `''` = pas encore choisi. */
  readonly subject: MessageSubject | '';
  readonly body: string;
}

export type ContactField = keyof ContactDraft;

export const EMPTY_DRAFT: ContactDraft = {
  fullName: '',
  email: '',
  phone: '',
  subject: '',
  body: '',
};

/** Champs du formulaire, dans l'ordre de la page (le premier en erreur reçoit le focus). */
export const CONTACT_FIELDS: readonly ContactField[] = [
  'fullName',
  'email',
  'phone',
  'subject',
  'body',
];

/** Champs obligatoires (template et API). */
const REQUIRED_FIELDS: readonly ContactField[] = ['fullName', 'email', 'subject', 'body'];

/** Longueurs maximales de l'API (CreateMessageDto). */
export const CONTACT_MAX_LENGTH = {
  fullName: 200,
  email: 254,
  phone: 30,
  body: 5000,
} as const;

/**
 * Sujets du formulaire, dans l'ordre du template. `param` : valeur de `?sujet=` dans l'adresse (la
 * même en français et en anglais, comme dans le template et les liens « Demander un devis »).
 */
export const SUBJECTS: readonly {
  readonly value: MessageSubject;
  readonly param: string;
  readonly label: () => string;
}[] = [
  { value: 'STAY', param: 'sejour', label: () => $localize`:@@contact.subject.stay:Un séjour` },
  {
    value: 'EVENT',
    param: 'evenement',
    label: () => $localize`:@@contact.subject.event:Un séminaire ou un événement`,
  },
  {
    value: 'RESTAURANT',
    param: 'restaurant',
    label: () => $localize`:@@contact.subject.restaurant:Le restaurant`,
  },
  { value: 'OTHER', param: 'autre', label: () => $localize`:@@contact.subject.other:Autre` },
];

/** Sujet de `?sujet=` ; une valeur inconnue est ignorée (null). */
export function subjectFromParam(param: string | null): MessageSubject | null {
  return SUBJECTS.find((subject) => subject.param === param)?.value ?? null;
}

/** Problème d'un champ, avec les codes de l'API (mêmes textes que ses erreurs par champ). */
export type ContactProblem = 'REQUIRED' | 'INVALID_EMAIL' | 'INVALID_PHONE';

/** Problèmes du formulaire, par champ (vide = tout est bon). Espaces de début et de fin ignorés. */
export function contactProblems(
  draft: ContactDraft,
): Partial<Record<ContactField, ContactProblem>> {
  const problems: Partial<Record<ContactField, ContactProblem>> = {};
  for (const field of REQUIRED_FIELDS) {
    if (!draft[field].trim()) {
      problems[field] = 'REQUIRED';
    }
  }
  if (!problems.email && !EMAIL_PATTERN.test(draft.email.trim())) {
    problems.email = 'INVALID_EMAIL';
  }
  const phone = draft.phone.trim();
  if (phone && !PHONE_PATTERN.test(phone)) {
    problems.phone = 'INVALID_PHONE';
  }
  return problems;
}

/** Premier champ en erreur dans l'ordre de la page, ou null. */
export function firstContactField(
  fields: Partial<Record<ContactField, unknown>>,
): ContactField | null {
  return CONTACT_FIELDS.find((field) => fields[field] !== undefined) ?? null;
}

/** Le champ de l'API est-il un champ du formulaire (sinon : champ piège ou champ inconnu) ? */
export function isContactField(field: string): field is ContactField {
  return (CONTACT_FIELDS as readonly string[]).includes(field);
}

/**
 * Message envoyé à l'API : textes sans espaces autour, téléphone vide → null, langue de la page,
 * champ piège seulement s'il est rempli.
 */
export function buildMessage(
  draft: ContactDraft,
  language: Language,
  website: string,
): ContactMessage {
  return {
    fullName: draft.fullName.trim(),
    email: draft.email.trim(),
    phone: optionalText(draft.phone),
    subject: draft.subject as MessageSubject,
    body: draft.body.trim(),
    language,
    ...(website ? { website } : {}),
  };
}
