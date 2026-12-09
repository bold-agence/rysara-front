import {
  ARRIVAL_TIMES,
  EMPTY_DETAILS,
  GuestDetails,
  detailsProblems,
  firstField,
  isGuestField,
  optionalText,
} from './booking-details';

const VALID: GuestDetails = {
  ...EMPTY_DETAILS,
  firstName: 'Awa',
  lastName: 'Test',
  email: 'awa.test@example.com',
  phone: '+221 70 000 00 00',
};

describe('booking details', () => {
  it('accepts complete details, optional fields left empty', () => {
    expect(detailsProblems(VALID)).toEqual({});
  });

  it('asks for the four required fields, blanks counting as empty', () => {
    expect(detailsProblems({ ...EMPTY_DETAILS, lastName: '   ' })).toEqual({
      firstName: 'REQUIRED',
      lastName: 'REQUIRED',
      email: 'REQUIRED',
      phone: 'REQUIRED',
    });
  });

  it('checks the e-mail like the template and the phone like the API', () => {
    expect(detailsProblems({ ...VALID, email: 'awa@example' })).toEqual({
      email: 'INVALID_EMAIL',
    });
    expect(detailsProblems({ ...VALID, phone: '70 abc' })).toEqual({ phone: 'INVALID_PHONE' });
    expect(detailsProblems({ ...VALID, phone: ' 33.822-60-60 ' })).toEqual({});
  });

  it('gives the first field in page order', () => {
    expect(firstField({ phone: 'X', firstName: 'Y' })).toBe('firstName');
    expect(firstField({})).toBeNull();
  });

  it('sends empty optional texts as null, others trimmed', () => {
    expect(optionalText('  ')).toBeNull();
    expect(optionalText(' Sénégal ')).toBe('Sénégal');
  });

  it('tells the guest fields from the stay fields', () => {
    expect(isGuestField('email')).toBe(true);
    expect(isGuestField('checkIn')).toBe(false);
    expect(isGuestField('extras.0')).toBe(false);
  });

  it('sends the arrival times in French (labels only are translated)', () => {
    expect(ARRIVAL_TIMES.map((time) => time.value)).toEqual([
      'Avant 12 h',
      '12 h – 15 h',
      '15 h – 18 h',
      '18 h – 21 h',
      'Après 21 h',
    ]);
  });
});
