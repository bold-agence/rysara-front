import { HttpErrorResponse } from '@angular/common/http';
import { RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { STATUS_PAGE_PATHS, setResponseStatus, statusPageRedirect } from './status-pages';

describe('status pages', () => {
  it('shows the 404 page for a missing accommodation, without changing the address', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const router = TestBed.inject(Router);
    const redirect = statusPageRedirect(
      router,
      new HttpErrorResponse({ status: 404, error: { code: 'ACCOMMODATION_NOT_FOUND' } }),
    );
    expect(router.serializeUrl(redirect.redirectTo)).toBe(`/${STATUS_PAGE_PATHS.notFound}`);
    expect(redirect.navigationBehaviorOptions?.skipLocationChange).toBe(true);
  });

  it('shows the 503 page when the API does not answer', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const router = TestBed.inject(Router);
    const redirect = statusPageRedirect(router, new HttpErrorResponse({ status: 0 }));
    expect(router.serializeUrl(redirect.redirectTo)).toBe(`/${STATUS_PAGE_PATHS.unavailable}`);
  });

  it('sets the status of the server response, with Retry-After for 503', () => {
    const response = { status: 200, headers: new Headers() };
    TestBed.configureTestingModule({ providers: [{ provide: RESPONSE_INIT, useValue: response }] });
    TestBed.runInInjectionContext(() => setResponseStatus(503));
    expect(response.status).toBe(503);
    expect(response.headers.get('Retry-After')).toBe('120');
  });

  it('does nothing in the browser', () => {
    expect(() => TestBed.runInInjectionContext(() => setResponseStatus(404))).not.toThrow();
  });
});
