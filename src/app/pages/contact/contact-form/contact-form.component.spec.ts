import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, ParamMap, convertToParamMap } from '@angular/router';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import { HotelInfo } from '../../../core/data/settings/hotel-info';
import { TEST_HOTEL_INFO, provideHotelInfo } from '../../../testing/hotel-info';
import { ContactMessage, MessageReceipt } from '../../../core/data/message/message.model';
import { MessageService } from '../../../core/data/message/message.service';
import { ApiError } from '../../../core/http/api-error';
import { fieldErrorMessage } from '../../../core/http/api-error-messages';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { ContactFormComponent, SEND_TIMEOUT_MS } from './contact-form.component';

describe('ContactFormComponent', () => {
  let send: ReturnType<typeof vi.fn<(message: ContactMessage) => Observable<MessageReceipt>>>;
  let query: BehaviorSubject<ParamMap>;

  function render(params: Record<string, string> = {}, hotel: HotelInfo | null = TEST_HOTEL_INFO) {
    send = vi.fn<(message: ContactMessage) => Observable<MessageReceipt>>(() =>
      of({ received: true }),
    );
    query = new BehaviorSubject(convertToParamMap(params));
    TestBed.configureTestingModule({
      providers: [
        { provide: CURRENT_LANG, useValue: 'fr' },
        { provide: MessageService, useValue: { send } },
        { provide: ActivatedRoute, useValue: { queryParamMap: query } },
        provideHotelInfo(hotel),
      ],
    });
    const fixture = TestBed.createComponent(ContactFormComponent);
    fixture.autoDetectChanges();
    const form = fixture.nativeElement as HTMLFormElement;
    document.body.appendChild(form);
    const field = <T extends HTMLElement>(id: string) => form.querySelector<T>(`#${id}`)!;
    const type = (id: string, value: string) => {
      const input = field<HTMLInputElement>(id);
      input.value = value;
      input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
      fixture.detectChanges();
    };
    const fill = () => {
      type('cName', 'Awa Test');
      type('cMail', 'awa.test@example.com');
      type('cSubject', 'EVENT');
      type('cMsg', 'Bonjour, une question.');
    };
    const submit = () => {
      form.dispatchEvent(new Event('submit', { cancelable: true }));
      fixture.detectChanges();
    };
    const error = () => field('cErr').textContent!.trim();
    const button = () => form.querySelector<HTMLButtonElement>('button[type=submit]')!;
    return { fixture, form, field, type, fill, submit, error, button };
  }

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('posts the form without putting anything in the address', () => {
    const { form } = render();
    expect(form.getAttribute('method')).toBe('post');
    expect(form.hasAttribute('novalidate')).toBe(true);
    expect(form.id).toBe('contactForm');
  });

  it('flags the missing fields and focuses the first one, without sending', () => {
    const { submit, error, field, type } = render();
    type('cMail', 'awa.test@example.com');
    submit();
    expect(send).not.toHaveBeenCalled();
    expect(error()).toBe('Merci de compléter les champs indiqués.');
    expect(document.activeElement).toBe(field('cName'));
    expect(field('cName').getAttribute('aria-invalid')).toBe('true');
    expect(field('cName').getAttribute('aria-describedby')).toBe('cErr');
    expect(field('cMail').getAttribute('aria-invalid')).toBeNull();

    type('cName', 'Awa Test');
    expect(field('cName').getAttribute('aria-invalid')).toBeNull();
  });

  it('flags a malformed e-mail or phone', () => {
    const { fill, submit, error, field, type } = render();
    fill();
    type('cTel', 'abc');
    submit();
    expect(send).not.toHaveBeenCalled();
    expect(error()).toBe(fieldErrorMessage('INVALID_PHONE'));
    expect(document.activeElement).toBe(field('cTel'));
  });

  it('sends once, then covers the form with « Message reçu » and focuses its title', async () => {
    const { fixture, fill, submit, form, field, button } = render();
    const pending = new Subject<MessageReceipt>();
    send.mockReturnValue(pending);
    fill();
    submit();
    submit();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toEqual({
      fullName: 'Awa Test',
      email: 'awa.test@example.com',
      phone: null,
      subject: 'EVENT',
      body: 'Bonjour, une question.',
      language: 'fr',
    });
    expect(button().disabled).toBe(true);
    expect(button().getAttribute('aria-busy')).toBe('true');
    expect(button().textContent!.trim()).toBe('Envoi…');

    pending.next({ received: true });
    pending.complete();
    await fixture.whenStable();
    expect(field('cDone').hidden).toBe(false);
    expect(document.activeElement).toBe(field('cDoneTitle'));
    expect(form.querySelector<HTMLElement>('.rfields')!.inert).toBe(true);
    expect(field<HTMLInputElement>('cName').value).toBe('');
    submit();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sends the honeypot only when a robot filled it', () => {
    const { fill, submit, type } = render();
    fill();
    type('cHp', 'https://spam.example.com');
    submit();
    expect(send.mock.calls[0][0].website).toBe('https://spam.example.com');
  });

  it('preselects the subject from ?sujet=, and ignores unknown values', () => {
    const { field } = render({ sujet: 'evenement' });
    expect(field<HTMLSelectElement>('cSubject').value).toBe('EVENT');

    query.next(convertToParamMap({ sujet: 'mariage' }));
    expect(field<HTMLSelectElement>('cSubject').value).toBe('EVENT');
    query.next(convertToParamMap({ sujet: 'restaurant' }));
    TestBed.tick();
    expect(field<HTMLSelectElement>('cSubject').value).toBe('RESTAURANT');
  });

  it('ignores an API subject code given in ?sujet=', () => {
    const { field } = render({ sujet: 'EVENT' });
    expect(field<HTMLSelectElement>('cSubject').value).toBe('');
  });

  it('flags the fields refused by the API and focuses the first one', () => {
    const { fill, submit, error, field } = render();
    send.mockReturnValue(
      throwError(
        () =>
          new ApiError(400, 'VALIDATION_FAILED', {
            body: 'TOO_LONG',
            email: 'INVALID_EMAIL',
            website: 'TOO_LONG',
          }),
      ),
    );
    fill();
    submit();
    expect(error()).toBe('E-mail : Adresse e-mail invalide.');
    expect(document.activeElement).toBe(field('cMail'));
    expect(field('cMsg').getAttribute('aria-invalid')).toBe('true');
    expect(field('cHp').getAttribute('aria-invalid')).toBeNull();
  });

  it('explains a refusal on no form field with the generic message', () => {
    const { fill, submit, error, button } = render();
    send.mockReturnValue(
      throwError(() => new ApiError(400, 'VALIDATION_FAILED', { website: 'TOO_LONG' })),
    );
    fill();
    submit();
    expect(error()).not.toBe('');
    expect(button().disabled).toBe(false);
  });

  it('explains too many sends and a message too long', () => {
    const { fill, submit, error } = render();
    fill();
    send.mockReturnValue(throwError(() => new ApiError(429, 'TOO_MANY_REQUESTS')));
    submit();
    expect(error()).toBe("Trop d'envois en peu de temps. Patientez une minute, puis réessayez.");
    send.mockReturnValue(throwError(() => new ApiError(413, 'PAYLOAD_TOO_LARGE')));
    submit();
    expect(error()).toBe('Votre message est trop long. Raccourcissez-le et réessayez.');
  });

  it('gives the hotel phone when the service is down', () => {
    const { fill, submit, error, button } = render();
    send.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 503, error: { code: 'INTERNAL_ERROR' } })),
    );
    fill();
    submit();
    expect(error()).toContain('le service est momentanément indisponible');
    expect(error()).toContain(TEST_HOTEL_INFO.phone.display);
    expect(button().disabled).toBe(false);
  });

  it('says the message may have left when the network drops', () => {
    const { fill, submit, error } = render();
    send.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    fill();
    submit();
    expect(error()).toBe(
      "La connexion a été interrompue pendant l'envoi : votre message est peut-être parti. " +
        `En cas de doute, renvoyez-le ou appelez-nous au ${TEST_HOTEL_INFO.phone.display}.`,
    );
  });

  it('without the API phone, the error messages do not quote any number', () => {
    const { fill, submit, error } = render({}, null);
    send.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
    fill();
    submit();
    expect(error()).toBe(
      "Votre message n'a pas pu être envoyé : le service est momentanément indisponible. " +
        'Réessayez dans quelques instants.',
    );
    send.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    submit();
    expect(error()).toBe(
      "La connexion a été interrompue pendant l'envoi : votre message est peut-être parti. " +
        'En cas de doute, renvoyez-le.',
    );
  });

  it('gives up after 30 s with the same « peut-être parti » text, and allows a new send', () => {
    vi.useFakeTimers();
    const { fixture, fill, submit, error, button } = render();
    send.mockReturnValue(new Subject<MessageReceipt>());
    fill();
    submit();
    vi.advanceTimersByTime(SEND_TIMEOUT_MS - 1);
    fixture.detectChanges();
    expect(button().disabled).toBe(true);
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(error()).toContain('votre message est peut-être parti');
    expect(button().disabled).toBe(false);
  });
});
