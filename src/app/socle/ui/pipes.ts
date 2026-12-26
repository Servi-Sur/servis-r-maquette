import { Pipe, PipeTransform } from '@angular/core';
import { Devise } from '../evenements';
import { formatMontant } from '../referentiel/montant';
import { formatTelephone, masquerTelephone } from '../referentiel/telephone';
import {
  formatDate, formatDateCourte, formatDateHeure, formatJour, heureDe, Horodatage, libelleMois,
} from '../temps';

export type FormatDate = 'date' | 'court' | 'dateHeure' | 'jour' | 'heure' | 'mois';

@Pipe({ name: 'dateFr' })
export class DateFrPipe implements PipeTransform {
  transform(h: Horodatage | null | undefined, format: FormatDate = 'date'): string {
    if (!h) return '';
    switch (format) {
      case 'court': return formatDateCourte(h);
      case 'dateHeure': return formatDateHeure(h);
      case 'jour': return formatJour(h);
      case 'heure': return heureDe(h).replace(':', ' h ');
      case 'mois': return libelleMois(h.slice(0, 7));
      default: return formatDate(h);
    }
  }
}

@Pipe({ name: 'telephone' })
export class TelephonePipe implements PipeTransform {
  transform(t: string | null | undefined, masque = false): string {
    if (!t) return '';
    return masque ? masquerTelephone(t) : formatTelephone(t);
  }
}

@Pipe({ name: 'montant' })
export class MontantPipe implements PipeTransform {
  transform(m: number | null | undefined, devise: Devise): string {
    return formatMontant(m ?? 0, devise);
  }
}
