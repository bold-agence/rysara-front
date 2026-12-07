/** Photo d'un hébergement : chemin `/assets/…` servi par le site, texte alternatif par langue. */
export interface Photo {
  readonly path: string;
  readonly alt: { readonly fr: string | null; readonly en: string | null };
}
