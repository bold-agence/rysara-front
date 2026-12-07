import { HttpErrorResponse } from '@angular/common/http';
import { ApiError, toApiError } from './api-error';

describe('toApiError', () => {
  it('keeps the code, field codes and conflicts, never the English message', () => {
    const error = toApiError(
      new HttpErrorResponse({
        status: 400,
        error: {
          statusCode: 400,
          code: 'VALIDATION_FAILED',
          message: 'Validation failed',
          errors: { email: 'INVALID_EMAIL', phone: 'INVALID_PHONE', ignored: 42 },
        },
      }),
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fieldErrors).toEqual({ email: 'INVALID_EMAIL', phone: 'INVALID_PHONE' });
    expect(error.message).not.toContain('Validation failed');
    expect(error.isUnavailable).toBe(false);
  });

  it('reads the nights refused by an availability check', () => {
    const conflicts = [{ accommodationId: 3, night: '2030-02-01', requested: 2, available: 1 }];
    const error = toApiError(
      new HttpErrorResponse({ status: 409, error: { code: 'NOT_ENOUGH_ROOMS', conflicts } }),
    );
    expect(error.code).toBe('NOT_ENOUGH_ROOMS');
    expect(error.conflicts).toEqual(conflicts);
  });

  it('marks a missing accommodation as not found', () => {
    const error = toApiError(
      new HttpErrorResponse({ status: 404, error: { code: 'ACCOMMODATION_NOT_FOUND' } }),
    );
    expect(error.isNotFound).toBe(true);
    expect(error.isUnavailable).toBe(false);
  });

  it('turns a code unknown to the site into UNKNOWN and keeps the received code', () => {
    const error = toApiError(
      new HttpErrorResponse({ status: 422, error: { code: 'BRAND_NEW_CODE', message: 'x' } }),
    );
    expect(error.code).toBe('UNKNOWN');
    expect(error.receivedCode).toBe('BRAND_NEW_CODE');
  });

  it('turns a body without code (proxy page, HTML) into UNKNOWN', () => {
    const error = toApiError(
      new HttpErrorResponse({ status: 502, error: '<html>Bad gateway</html>' }),
    );
    expect(error.code).toBe('UNKNOWN');
    expect(error.receivedCode).toBeNull();
    expect(error.isUnavailable).toBe(true);
  });

  it('turns a network failure or any other error into NO_RESPONSE', () => {
    for (const failure of [
      new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' }),
      new TypeError('fetch failed'),
      'boom',
    ]) {
      const error = toApiError(failure);
      expect(error.status).toBe(0);
      expect(error.code).toBe('NO_RESPONSE');
      expect(error.isUnavailable).toBe(true);
    }
  });

  it('treats 429 and 5xx as the API being unavailable', () => {
    for (const [status, code] of [
      [429, 'TOO_MANY_REQUESTS'],
      [500, 'INTERNAL_ERROR'],
    ] as const) {
      const error = toApiError(new HttpErrorResponse({ status, error: { code } }));
      expect(error.code).toBe(code);
      expect(error.isUnavailable).toBe(true);
    }
  });

  it('returns an ApiError unchanged', () => {
    const error = new ApiError(404, 'NOT_FOUND');
    expect(toApiError(error)).toBe(error);
  });
});
