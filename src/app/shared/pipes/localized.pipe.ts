import { Pipe, PipeTransform, inject } from '@angular/core';
import { LocalizedText } from '../../core/data/localized-text.model';
import { CURRENT_LANG } from '../../core/i18n/current-lang';

/** Texte `{ fr, en }` venant de l'API, dans la langue de la page : `accommodation.name | localized`. */
@Pipe({ name: 'localized' })
export class LocalizedPipe implements PipeTransform {
  private readonly lang = inject(CURRENT_LANG);

  transform(text: LocalizedText | null | undefined): string {
    return text ? text[this.lang] : '';
  }
}
