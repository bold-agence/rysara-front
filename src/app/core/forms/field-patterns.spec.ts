import { EMAIL_PATTERN, PHONE_PATTERN, optionalText } from './field-patterns';

describe('field patterns', () => {
  it('accepts a plausible e-mail address only', () => {
    expect(EMAIL_PATTERN.test('awa.essai@example.com')).toBe(true);
    expect(EMAIL_PATTERN.test('awa.essai@example')).toBe(false);
    expect(EMAIL_PATTERN.test('awa essai@example.com')).toBe(false);
  });

  it('accepts the phone numbers the API accepts', () => {
    expect(PHONE_PATTERN.test('+221 70 000 00 00')).toBe(true);
    expect(PHONE_PATTERN.test('70.000.00-00')).toBe(true);
    expect(PHONE_PATTERN.test('abc')).toBe(false);
    expect(PHONE_PATTERN.test('+221')).toBe(false);
  });

  it('sends empty optional texts as null, others trimmed', () => {
    expect(optionalText('  ')).toBeNull();
    expect(optionalText(' Sénégal ')).toBe('Sénégal');
  });
});
