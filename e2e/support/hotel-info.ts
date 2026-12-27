/**
 * Coordonnées et horaires de l'hôtel lus dans l'API (GET /api/settings), pour vérifier que le site
 * affiche les mêmes : aucune valeur n'est écrite dans les tests.
 */
import { expect } from '@playwright/test';
import { API_URL } from './viewports';

export interface ApiSettings {
  readonly name: string;
  readonly address: string;
  readonly phone: string;
  readonly whatsapp: string | null;
  readonly email: string;
  readonly checkInTime: string;
  readonly checkOutTime: string;
}

export async function apiSettings(): Promise<ApiSettings> {
  const response = await fetch(`${API_URL}/settings`);
  expect(response.ok, `API ${API_URL} : paramètres`).toBe(true);
  return (await response.json()) as ApiSettings;
}

/** Montants des services du site (GET /api/extras), par code. */
export async function apiExtraPrice(code: string): Promise<number> {
  const response = await fetch(`${API_URL}/extras`);
  expect(response.ok, `API ${API_URL} : services`).toBe(true);
  const extras = (await response.json()) as { code: string; price: number | null }[];
  return extras.find((extra) => extra.code === code)?.price ?? 0;
}

/** « 15:00 » → « 15 h », « 15:30 » → « 15 h 30 » (espaces simples après `plain`). */
export const frHour = (time: string) => {
  const [hours, minutes] = time.split(':');
  return minutes === '00' ? `${Number(hours)} h` : `${Number(hours)} h ${minutes}`;
};

/** « 15:00 » → « 3 pm », « 09:30 » → « 9:30 am ». */
export const enHour = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  const twelve = hours % 12 === 0 ? 12 : hours % 12;
  const suffix = hours < 12 ? 'am' : 'pm';
  return minutes === 0
    ? `${twelve} ${suffix}`
    : `${twelve}:${String(minutes).padStart(2, '0')} ${suffix}`;
};

/** Lien d'appel du numéro : `tel:+221…`. */
export const telHref = (phone: string) =>
  `tel:${phone.trim().startsWith('+') ? '+' : ''}${phone.replace(/\D/g, '')}`;

/** Montant à la française (« 35 000 FCFA ») ou à l'anglaise (« 35,000 FCFA »). */
export const frAmount = (value: number) =>
  `${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
export const enAmount = (value: number) => `${value.toLocaleString('en-US')} FCFA`;
