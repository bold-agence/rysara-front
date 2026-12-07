import { HttpErrorResponse } from '@angular/common/http';
import { clearTranslations, loadTranslations } from '@angular/localize';
import englishMessages from '../../../locale/messages.en.json';
import { toApiError } from './api-error';
import {
  API_ERROR_MESSAGES,
  FIELD_ERROR_MESSAGES,
  apiErrorMessage,
  fieldErrorMessage,
} from './api-error-messages';
import { API_ERROR_CODES, FIELD_ERROR_CODES } from './error-codes';

const translations: Record<string, string> = englishMessages.translations;

/** Textes d'une table, en français (source) puis en anglais (messages.en.json). */
function textsOf<Code extends string>(
  messages: Record<Code, () => string>,
  code: Code,
): { fr: string; en: string } {
  clearTranslations();
  const fr = messages[code]();
  loadTranslations(translations);
  const en = messages[code]();
  clearTranslations();
  return { fr, en };
}

describe('error messages', () => {
  afterEach(() => clearTranslations());

  it.each(API_ERROR_CODES)('has a French and an English text for the API code %s', (code) => {
    expect(translations[`error.${code}`], `error.${code} in messages.en.json`).toBeTruthy();
    const { fr, en } = textsOf(API_ERROR_MESSAGES, code);
    expect(fr.trim()).not.toBe('');
    expect(en.trim()).not.toBe('');
    expect(en).toBe(translations[`error.${code}`]);
    expect(en).not.toBe(fr);
  });

  it.each(FIELD_ERROR_CODES)('has a French and an English text for the field code %s', (code) => {
    expect(translations[`field.${code}`], `field.${code} in messages.en.json`).toBeTruthy();
    const { fr, en } = textsOf(FIELD_ERROR_MESSAGES, code);
    expect(fr.trim()).not.toBe('');
    expect(en.trim()).not.toBe('');
    expect(en).toBe(translations[`field.${code}`]);
    expect(en).not.toBe(fr);
  });

  it('has no English text for a code the site does not know', () => {
    const known = new Set([
      ...API_ERROR_CODES.map((code) => `error.${code}`),
      ...FIELD_ERROR_CODES.map((code) => `field.${code}`),
    ]);
    const orphans = Object.keys(translations).filter(
      (id) => (id.startsWith('error.') || id.startsWith('field.')) && !known.has(id),
    );
    expect(orphans).toEqual([]);
  });

  it('never shows the English message sent by the API', () => {
    const error = toApiError(
      new HttpErrorResponse({
        status: 409,
        error: { code: 'NOT_ENOUGH_ROOMS', message: 'Not enough rooms on 2030-01-01' },
      }),
    );
    expect(apiErrorMessage(error)).toBe(API_ERROR_MESSAGES.NOT_ENOUGH_ROOMS());
    expect(apiErrorMessage(error)).not.toContain('Not enough rooms');
  });

  it('falls back to the generic texts for unknown codes', () => {
    const error = toApiError(
      new HttpErrorResponse({ status: 418, error: { code: 'TEAPOT', message: 'I am a teapot' } }),
    );
    expect(apiErrorMessage(error)).toBe(API_ERROR_MESSAGES.UNKNOWN());
    expect(fieldErrorMessage('SOMETHING_NEW')).toBe(FIELD_ERROR_MESSAGES.INVALID_VALUE());
    expect(fieldErrorMessage('INVALID_EMAIL')).toBe(FIELD_ERROR_MESSAGES.INVALID_EMAIL());
  });
});
