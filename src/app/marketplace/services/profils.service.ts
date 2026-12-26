import { computed, inject, Injectable } from '@angular/core';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { Commune } from '../../socle/referentiel/communes';
import { Compte } from '../../socle/socle.modeles';
import { EtatMarketplaceService } from '../etat-marketplace';
import { Justificatif, Metier, ProfilPro } from '../modeles';
import { PHOTOS_MAX } from '../regles/moderation';
import { rechercher } from '../regles/recherche';
import { calculerReputation, estVerifie, Reputation } from '../regles/reputation';

export interface VuePro {
  profil: ProfilPro;
  compte: Compte;
  reputation: Reputation;
  verifie: boolean;
  /** Visible dans les recherches : compte actif, consentement donné, profil non retiré. */
  visible: boolean;
}

/** Profils des professionnels, recherche et fiche (FP1, FP2, FP3, FP11 côté professionnel). */
@Injectable({ providedIn: 'root' })
export class Profils {
  private readonly mkt = inject(EtatMarketplaceService);
  private readonly comptes = inject(Comptes);
  private readonly horloge = inject(Horloge);

  readonly vues = computed<VuePro[]>(() => {
    const { profils, prestations, avis } = this.mkt.etat();
    const comptes = this.comptes.tous();
    return profils
      .map((profil) => {
        const compte = comptes.find((c) => c.id === profil.compteId);
        if (!compte) return null;
        return {
          profil,
          compte,
          reputation: calculerReputation(profil.compteId, prestations, avis),
          verifie: estVerifie(compte, profil),
          visible: compte.statut === 'actif' && compte.consentement.donne && !profil.retire && profil.metiers.length > 0,
        };
      })
      .filter((v): v is VuePro => v !== null);
  });

  vue(compteId: string): VuePro | undefined {
    return this.vues().find((v) => v.profil.compteId === compteId);
  }

  rechercher(metier: Metier | null, commune: Commune | null) {
    const candidats = this.vues()
      .filter((v) => v.visible)
      .map((v) => ({
        vue: v,
        compteId: v.profil.compteId,
        metiers: v.profil.metiers,
        commune: v.profil.commune,
        zones: v.profil.zones,
        verifie: v.verifie,
        note: v.reputation.note,
        nbConfirmees: v.reputation.nbConfirmees,
      }));
    return rechercher(candidats, metier, commune);
  }

  modifierFiche(compteId: string, champs: Partial<Pick<ProfilPro, 'metiers' | 'commune' | 'zones' | 'description' | 'tarifs' | 'disponibilites' | 'photos'>>): string | null {
    if (champs.photos && champs.photos.length > PHOTOS_MAX) return `${PHOTOS_MAX} photos au maximum.`;
    if (champs.metiers && champs.metiers.length === 0) return 'Choisissez au moins un métier.';
    this.majProfil(compteId, (p) => ({ ...p, ...champs }));
    return null;
  }

  ajouterJustificatif(compteId: string, nom: string, nature: Justificatif['nature']): void {
    const j: Justificatif = { id: this.mkt.id('just'), nom, nature, deposeLe: this.horloge.maintenant() };
    this.majProfil(compteId, (p) => ({ ...p, dossier: { ...p.dossier, justificatifs: [...p.dossier.justificatifs, j] } }));
  }

  retirerJustificatif(compteId: string, justificatifId: string): void {
    this.majProfil(compteId, (p) => ({
      ...p,
      dossier: { ...p.dossier, justificatifs: p.dossier.justificatifs.filter((j) => j.id !== justificatifId) },
    }));
  }

  /** Le dossier part en vérification : l'administrateur a 48 h ouvrées (FP11). */
  soumettreDossier(compteId: string): string | null {
    const v = this.vue(compteId);
    if (!v) return 'Profil introuvable.';
    if (!v.profil.dossier.justificatifs.some((j) => j.nature === 'identite')) return "Ajoutez au moins une pièce d'identité.";
    if (v.profil.dossier.statut === 'en_attente' || v.profil.dossier.statut === 'valide') return 'Dossier déjà soumis.';
    const maintenant = this.horloge.maintenant();
    this.majProfil(compteId, (p) => ({
      ...p,
      dossier: {
        ...p.dossier,
        statut: 'en_attente',
        soumisLe: maintenant,
        historique: [...p.dossier.historique, { date: maintenant, decision: 'soumis', par: p.compteId }],
      },
    }));
    return null;
  }

  /** Crée un profil vide pour un professionnel qui vient de s'inscrire. */
  creerProfilSiAbsent(compte: Compte): void {
    if (this.mkt.etat().profils.some((p) => p.compteId === compte.id)) return;
    const profil: ProfilPro = {
      compteId: compte.id,
      metiers: [],
      commune: compte.commune,
      zones: [],
      description: '',
      tarifs: [],
      disponibilites: '',
      photos: [],
      dossier: { statut: 'non_soumis', justificatifs: [], historique: [] },
      retire: false,
    };
    this.mkt.modifier((e) => ({ ...e, profils: [...e.profils, profil] }));
  }

  majProfil(compteId: string, fn: (p: ProfilPro) => ProfilPro): void {
    this.mkt.modifier((e) => ({ ...e, profils: e.profils.map((p) => (p.compteId === compteId ? fn(p) : p)) }));
  }
}
