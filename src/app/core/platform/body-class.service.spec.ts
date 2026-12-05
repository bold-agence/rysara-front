import { TestBed } from '@angular/core/testing';
import { BodyClassService } from './body-class.service';

describe('BodyClassService', () => {
  afterEach(() => document.body.classList.remove('menu-open'));

  it('adds and removes a class on <body>', () => {
    const service = TestBed.inject(BodyClassService);
    service.toggle('menu-open', true);
    expect(document.body.classList.contains('menu-open')).toBe(true);
    expect(service.has('menu-open')).toBe(true);
    service.toggle('menu-open', false);
    expect(service.has('menu-open')).toBe(false);
  });
});
