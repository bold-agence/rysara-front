import {
  ContactDraft,
  EMPTY_DRAFT,
  buildMessage,
  contactProblems,
  firstContactField,
  isContactField,
  subjectFromParam,
} from './contact-message';

const draft = (overrides: Partial<ContactDraft> = {}): ContactDraft => ({
  fullName: 'Awa Test',
  email: 'awa.test@example.com',
  phone: '',
  subject: 'STAY',
  body: 'Bonjour, une question sur votre hôtel.',
  ...overrides,
});

describe('contact message', () => {
  it('reads ?sujet= with the template values and ignores unknown ones', () => {
    expect(subjectFromParam('sejour')).toBe('STAY');
    expect(subjectFromParam('evenement')).toBe('EVENT');
    expect(subjectFromParam('restaurant')).toBe('RESTAURANT');
    expect(subjectFromParam('autre')).toBe('OTHER');
    expect(subjectFromParam('EVENT')).toBeNull();
    expect(subjectFromParam('mariage')).toBeNull();
    expect(subjectFromParam(null)).toBeNull();
  });

  it('requires the name, e-mail, subject and message, not the phone', () => {
    expect(contactProblems(EMPTY_DRAFT)).toEqual({
      fullName: 'REQUIRED',
      email: 'REQUIRED',
      subject: 'REQUIRED',
      body: 'REQUIRED',
    });
    expect(contactProblems(draft({ fullName: '   ', body: '\n' }))).toEqual({
      fullName: 'REQUIRED',
      body: 'REQUIRED',
    });
    expect(contactProblems(draft())).toEqual({});
  });

  it('checks the e-mail, and the phone only when filled', () => {
    expect(contactProblems(draft({ email: 'awa.test@example' }))).toEqual({
      email: 'INVALID_EMAIL',
    });
    expect(contactProblems(draft({ phone: 'abc' }))).toEqual({ phone: 'INVALID_PHONE' });
    expect(contactProblems(draft({ phone: ' +221 70 000 00 00 ' }))).toEqual({});
  });

  it('gives the first field in page order, and knows the form fields', () => {
    expect(firstContactField({ body: 'REQUIRED', email: 'INVALID_EMAIL' })).toBe('email');
    expect(firstContactField({})).toBeNull();
    expect(isContactField('phone')).toBe(true);
    expect(isContactField('website')).toBe(false);
    expect(isContactField('language')).toBe(false);
  });

  it('builds the API message: trimmed texts, empty phone as null, honeypot only if filled', () => {
    const message = buildMessage(
      draft({ fullName: ' Awa Test ', email: ' awa.test@example.com ', body: ' Bonjour. ' }),
      'en',
      '',
    );
    expect(message).toEqual({
      fullName: 'Awa Test',
      email: 'awa.test@example.com',
      phone: null,
      subject: 'STAY',
      body: 'Bonjour.',
      language: 'en',
    });
    expect(buildMessage(draft({ phone: ' +221 70 000 00 00 ' }), 'fr', 'robot').phone).toBe(
      '+221 70 000 00 00',
    );
    expect(buildMessage(draft(), 'fr', 'robot').website).toBe('robot');
  });
});
