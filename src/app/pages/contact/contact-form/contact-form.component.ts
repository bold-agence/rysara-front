import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TimeoutError, timeout } from 'rxjs';
import { HotelInfoStore } from '../../../core/data/settings/hotel-info.store';
import { MessageSubject } from '../../../core/data/message/message.model';
import { MessageService } from '../../../core/data/message/message.service';
import { ApiError, toApiError } from '../../../core/http/api-error';
import { apiErrorMessage, fieldErrorMessage } from '../../../core/http/api-error-messages';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import {
  CONTACT_FIELDS,
  CONTACT_MAX_LENGTH,
  ContactDraft,
  ContactField,
  ContactProblem,
  EMPTY_DRAFT,
  SUBJECTS,
  buildMessage,
  contactProblems,
  firstContactField,
  isContactField,
  subjectFromParam,
} from '../contact-message';

/**
 * Délai maximal de l'envoi : l'API écrit le message puis prévient l'hôtel par e-mail avant de
 * répondre. Au-delà, le message est peut-être parti (texte « peut-être parti », choix validé).
 */
export const SEND_TIMEOUT_MS = 30_000;

/** Identifiants des champs (ceux du template), pour le focus et les libellés. */
const FIELD_IDS: Readonly<Record<ContactField, string>> = {
  fullName: 'cName',
  email: 'cMail',
  phone: 'cTel',
  subject: 'cSubject',
  body: 'cMsg',
};

/**
 * Formulaire « Écrivez-nous » de la page Contact (`form.cform`, rysara.js : « Page Contact ») :
 * nom, e-mail, téléphone facultatif, sujet (pré-choisi par `?sujet=`), message et champ piège.
 * - Contrôles du template avant l'envoi (champs signalés, focus sur le premier) ;
 * - un seul envoi à la fois (bouton désactivé, « Envoi… ») ; rien n'est gardé dans le navigateur ;
 * - réussite : « Message reçu » recouvre le formulaire, le focus va à son titre ;
 * - erreurs de l'API : champ refusé, trop d'envois, message trop long, service indisponible, réseau
 *   coupé ou délai dépassé (« peut-être parti », avec le téléphone de l'hôtel).
 * `method="post"` : un envoi avant le chargement des scripts ne met rien dans l'adresse.
 */
@Component({
  selector: 'form[ry-contact-form]',
  templateUrl: './contact-form.component.html',
  styleUrl: './contact-form.component.css',
  host: {
    class: 'cform',
    id: 'contactForm',
    method: 'post',
    novalidate: '',
    '(submit)': 'submit($event)',
  },
})
export class ContactFormComponent {
  private readonly lang = inject(CURRENT_LANG);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  /** Téléphone cité par les messages d'erreur d'envoi (sans lui, le message ne le cite pas). */
  private readonly hotel = inject(HotelInfoStore).info;
  private readonly host = inject<ElementRef<HTMLFormElement>>(ElementRef);

  protected readonly subjects = SUBJECTS;
  protected readonly ids = FIELD_IDS;
  protected readonly maxLength = CONTACT_MAX_LENGTH;
  protected readonly labels = {
    fullName: fieldLabel('fullName'),
    email: fieldLabel('email'),
    phone: fieldLabel('phone'),
    subject: fieldLabel('subject'),
    body: fieldLabel('body'),
  };
  protected readonly sendText = $localize`:@@contact.form.send:Envoyer le message`;
  protected readonly sendingText = $localize`:@@contact.form.sending:Envoi…`;

  protected readonly draft = signal<ContactDraft>(EMPTY_DRAFT);
  /** Champ piège : un visiteur ne le remplit jamais, un robot souvent. */
  protected readonly website = signal('');
  /** Champs signalés (code de l'erreur, celui de l'API ou du contrôle du template). */
  protected readonly fieldErrors = signal<Partial<Record<ContactField, string>>>({});
  protected readonly message = signal('');
  protected readonly sending = signal(false);
  protected readonly done = signal(false);

  constructor() {
    // Sujet pré-choisi par l'adresse (« Demander un devis » : ?sujet=evenement), aussi quand
    // l'adresse change sans quitter la page. Une valeur inconnue est ignorée.
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        const subject = subjectFromParam(params.get('sujet'));
        if (subject) {
          this.setField('subject', subject);
        }
      });
    this.keepTypedValues();
  }

  /**
   * Hydratation de la page rendue par le serveur : ce que le visiteur a déjà saisi avant le
   * démarrage de l'application est repris (sans cela, les liaisons `[value]` videraient les
   * champs). Rien à reprendre au rendu serveur ni après un changement de page dans le site : les
   * champs n'existent pas encore.
   */
  private keepTypedValues(): void {
    const form = this.host.nativeElement;
    const typed = (id: string): string =>
      form.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`#${id}`)
        ?.value ?? '';
    for (const field of CONTACT_FIELDS) {
      const value = typed(FIELD_IDS[field]);
      if (field === 'subject') {
        const subject = SUBJECTS.find((item) => item.value === value)?.value;
        if (subject) {
          this.setField('subject', subject);
        }
      } else if (value) {
        this.setField(field, value);
      }
    }
    this.website.set(typed('cHp'));
  }

  protected invalid(field: ContactField): boolean {
    return this.fieldErrors()[field] !== undefined;
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
  }

  /** Saisie d'un champ : le champ n'est plus signalé. */
  protected setField(field: ContactField, value: string): void {
    this.draft.update((draft) => ({ ...draft, [field]: value }));
    if (this.invalid(field)) {
      const errors = { ...this.fieldErrors() };
      delete errors[field];
      this.fieldErrors.set(errors);
    }
  }

  protected setSubject(value: string): void {
    this.setField('subject', value as MessageSubject | '');
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.sending() || this.done()) {
      return;
    }
    const problems = contactProblems(this.draft());
    const first = firstContactField(problems);
    this.fieldErrors.set(problems);
    if (first) {
      this.message.set(problemsMessage(problems, first));
      this.focusField(first);
      return;
    }
    this.message.set('');
    this.send();
  }

  private send(): void {
    this.sending.set(true);
    this.messages
      .send(buildMessage(this.draft(), this.lang, this.website()))
      .pipe(timeout({ first: SEND_TIMEOUT_MS }), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.onSent(),
        error: (error: unknown) => this.onError(error),
      });
  }

  private onSent(): void {
    this.sending.set(false);
    this.done.set(true);
    this.draft.set(EMPTY_DRAFT);
    this.website.set('');
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('#cDoneTitle')?.focus(),
      { injector: this.injector },
    );
  }

  private onError(error: unknown): void {
    this.sending.set(false);
    if (error instanceof TimeoutError) {
      this.message.set(uncertainText(this.hotel()?.phone.display ?? null));
      return;
    }
    const apiError = error instanceof ApiError ? error : toApiError(error);
    switch (apiError.code) {
      case 'VALIDATION_FAILED':
        if (this.onFieldErrors(apiError)) {
          return;
        }
        break;
      case 'TOO_MANY_REQUESTS':
      case 'PAYLOAD_TOO_LARGE':
        this.message.set(apiErrorMessage(apiError));
        return;
    }
    if (apiError.status === 0) {
      this.message.set(uncertainText(this.hotel()?.phone.display ?? null));
    } else if (apiError.status >= 500) {
      const phone = this.hotel()?.phone.display;
      this.message.set(
        phone
          ? $localize`:@@contact.error.unavailable:Votre message n'a pas pu être envoyé : le service est momentanément indisponible. Réessayez dans quelques instants, ou appelez-nous au ${phone}:phone:.`
          : $localize`:@@contact.error.unavailableNoPhone:Votre message n'a pas pu être envoyé : le service est momentanément indisponible. Réessayez dans quelques instants.`,
      );
    } else {
      this.message.set(apiErrorMessage(apiError));
    }
  }

  /** 400 sur des champs du formulaire : champs signalés, focus sur le premier. */
  private onFieldErrors(error: ApiError): boolean {
    const fields = Object.fromEntries(
      Object.entries(error.fieldErrors).filter(([field]) => isContactField(field)),
    ) as Partial<Record<ContactField, string>>;
    const first = firstContactField(fields);
    if (!first) {
      return false;
    }
    this.fieldErrors.set(fields);
    this.message.set(`${fieldLabel(first)} : ${fieldErrorMessage(fields[first] ?? '')}`);
    this.focusField(first);
    return true;
  }

  private focusField(field: ContactField): void {
    this.host.nativeElement.querySelector<HTMLElement>(`#${FIELD_IDS[field]}`)?.focus();
  }
}

/** Libellé d'un champ (sans l'astérisque des champs obligatoires). */
export function fieldLabel(field: ContactField): string {
  switch (field) {
    case 'fullName':
      return $localize`:@@contact.field.fullName:Nom complet`;
    case 'email':
      return $localize`:@@contact.field.email:E-mail`;
    case 'phone':
      return $localize`:@@contact.field.phone:Téléphone / WhatsApp`;
    case 'subject':
      return $localize`:@@contact.field.subject:Votre demande concerne`;
    case 'body':
      return $localize`:@@contact.field.body:Votre message`;
  }
}

/** Message des contrôles : celui du template s'il manque un champ, sinon l'erreur de forme. */
function problemsMessage(
  problems: Partial<Record<ContactField, ContactProblem>>,
  first: ContactField,
): string {
  if (Object.values(problems).includes('REQUIRED')) {
    return $localize`:@@contact.error.fill:Merci de compléter les champs indiqués.`;
  }
  return fieldErrorMessage(problems[first] ?? '');
}

/** Coupure réseau ou délai dépassé : le message a pu arriver (renvoi sans risque). */
function uncertainText(phone: string | null): string {
  return phone
    ? $localize`:@@contact.error.uncertain:La connexion a été interrompue pendant l'envoi : votre message est peut-être parti. En cas de doute, renvoyez-le ou appelez-nous au ${phone}:phone:.`
    : $localize`:@@contact.error.uncertainNoPhone:La connexion a été interrompue pendant l'envoi : votre message est peut-être parti. En cas de doute, renvoyez-le.`;
}
