import { ajouterHeures, ajouterHeuresOuvrees, differenceHeures, heuresOuvreesEntre, Horodatage } from '../../socle/temps';
import { ProfilPro } from '../modeles';

export const DELAI_DOSSIER_HEURES_OUVREES = 48;
export const DELAI_SIGNALEMENT_HEURES = 72;
export const PHOTOS_MAX = 10;

/** FP11 : échéance et délai restant d'un dossier, en heures ouvrées. */
export function delaiDossier(soumisLe: Horodatage, maintenant: Horodatage): { echeance: Horodatage; restant: number } {
  const echeance = ajouterHeuresOuvrees(soumisLe, DELAI_DOSSIER_HEURES_OUVREES);
  return { echeance, restant: heuresOuvreesEntre(maintenant, echeance) };
}

/** FP12 : échéance et délai restant d'un signalement, 72 h calendaires. */
export function delaiSignalement(date: Horodatage, maintenant: Horodatage): { echeance: Horodatage; restant: number } {
  const echeance = ajouterHeures(date, DELAI_SIGNALEMENT_HEURES);
  return { echeance, restant: differenceHeures(maintenant, echeance) };
}

/** FP11 : un refus doit toujours être motivé. */
export function motifValide(motif: string | undefined): boolean {
  return !!motif && motif.trim().length >= 5;
}

export interface AlertePhotos {
  photo: string;
  profils: string[];
}

/** FA11 : mêmes photos utilisées sur plusieurs profils. */
export function photosEnDouble(profils: readonly Pick<ProfilPro, 'compteId' | 'photos'>[]): AlertePhotos[] {
  const parPhoto = new Map<string, string[]>();
  for (const p of profils) {
    for (const photo of new Set(p.photos)) parPhoto.set(photo, [...(parPhoto.get(photo) ?? []), p.compteId]);
  }
  return [...parPhoto.entries()].filter(([, ids]) => ids.length > 1).map(([photo, ids]) => ({ photo, profils: ids }));
}
