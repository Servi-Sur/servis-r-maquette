import { ajouterJours, debutSemaine, Horodatage, jourDe } from '../../socle/temps';
import { RendezVous } from '../modeles';

export function rdvDuJour(rdvs: readonly RendezVous[], jour: Horodatage): RendezVous[] {
  const j = jourDe(jour);
  return rdvs.filter((r) => jourDe(r.date) === j).sort((a, b) => a.date.localeCompare(b.date));
}

/** Les 7 jours (lundi à dimanche) de la semaine contenant `jour`, avec leurs rendez-vous. */
export function semaine(rdvs: readonly RendezVous[], jour: Horodatage): { jour: Horodatage; rdvs: RendezVous[] }[] {
  const lundi = debutSemaine(jour);
  return Array.from({ length: 7 }, (_, i) => {
    const j = ajouterJours(lundi, i);
    return { jour: j, rdvs: rdvDuJour(rdvs, j) };
  });
}

/**
 * FP7 : rappel la veille. Un rendez-vous prévu demain (selon l'horloge simulée) dont le rappel
 * n'est pas encore parti doit être rappelé. Un rendez-vous déjà passé n'est jamais rappelé.
 */
export function rappelsDus(rdvs: readonly RendezVous[], maintenant: Horodatage): RendezVous[] {
  const demain = jourDe(ajouterJours(maintenant, 1));
  return rdvs.filter((r) => r.statut === 'prevu' && !r.rappelEnvoye && jourDe(r.date) === demain && r.date > maintenant);
}

export function prochainsRdv(rdvs: readonly RendezVous[], maintenant: Horodatage, n = 5): RendezVous[] {
  return rdvs
    .filter((r) => r.statut === 'prevu' && r.date >= jourDe(maintenant))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, n);
}
