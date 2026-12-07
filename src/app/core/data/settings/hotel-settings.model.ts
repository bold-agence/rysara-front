/** Paramètres publics de l'hôtel (GET /api/settings) : coordonnées et horaires. */
export interface HotelSettings {
  readonly name: string;
  readonly address: string;
  readonly phone: string;
  readonly whatsapp: string | null;
  readonly email: string;
  /** Heure d'arrivée, `HH:MM`. */
  readonly checkInTime: string;
  /** Heure de départ, `HH:MM`. */
  readonly checkOutTime: string;
}
