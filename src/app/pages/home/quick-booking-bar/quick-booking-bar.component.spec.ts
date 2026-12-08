import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { CURRENT_LANG } from '../../../core/i18n/current-lang';
import { Lang } from '../../../core/i18n/route-paths';
import { QuickBookingBarComponent } from './quick-booking-bar.component';

describe('QuickBookingBarComponent', () => {
  let fixture: ComponentFixture<QuickBookingBarComponent>;
  let element: HTMLElement;
  const navigate = vi.fn().mockResolvedValue(true);

  function render(lang: Lang): void {
    navigate.mockClear();
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({
      providers: [
        { provide: CURRENT_LANG, useValue: lang },
        { provide: Router, useValue: { navigate } },
      ],
    });
    fixture = TestBed.createComponent(QuickBookingBarComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
  }

  const select = (id: string, value: string) => {
    const field = element.querySelector<HTMLSelectElement>(`#${id}`)!;
    field.value = value;
    field.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  const submit = () =>
    element.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));

  afterEach(() => vi.unstubAllGlobals());

  it('starts with no dates, 1 room, 2 adults and no child', () => {
    render('fr');
    const values = Array.from(element.querySelectorAll('.rf__val')).map((v) => v.textContent);
    expect(values).toEqual(['Choisir', 'Choisir']);
    expect(element.querySelector<HTMLSelectElement>('#qbQty')!.value).toBe('1');
    expect(element.querySelector<HTMLSelectElement>('#qbAd')!.value).toBe('2');
    expect(element.querySelector<HTMLSelectElement>('#qbCh')!.value).toBe('0');
  });

  it('sends the choices to the booking page, without the missing dates', () => {
    render('fr');
    select('qbQty', '2');
    select('qbAd', '3');
    select('qbCh', '1');
    submit();
    expect(navigate).toHaveBeenCalledWith(['/reservation'], {
      queryParams: { qty: '2', ad: '3', ch: '1' },
    });
  });

  it('adds the dates picked in the calendar (English page: /en/ comes from the base href)', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2031, 0, 15, 12));
    render('en');
    element.querySelector<HTMLButtonElement>('.rf--date')!.click();
    vi.advanceTimersToNextFrame();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.cal__d[data-d="2031-02-03"]')!.click();
    fixture.detectChanges();
    element.querySelector<HTMLButtonElement>('.cal__d[data-d="2031-02-05"]')!.click();
    fixture.detectChanges();

    expect(element.querySelector('.rf--date .rf__val')!.textContent).toBe('Mon 3 Feb');
    submit();
    expect(navigate).toHaveBeenCalledWith(['/booking'], {
      queryParams: { in: '2031-02-03', out: '2031-02-05', qty: '1', ad: '2', ch: '0' },
    });
    vi.useRealTimers();
  });
});
