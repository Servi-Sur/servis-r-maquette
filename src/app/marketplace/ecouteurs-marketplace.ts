import { inject, Injectable } from '@angular/core';
import { BusEvenements } from '../socle/bus.service';
import { Comptes } from '../socle/comptes.service';
import { EtatMarketplaceService } from './etat-marketplace';
import { DocumentsClient } from './services/documents-client.service';
import { Prestations } from './services/prestations.service';
import { Profils } from './services/profils.service';

/** Réactions de la marketplace aux événements venus du CRM et du socle. */
@Injectable({ providedIn: 'root' })
export class EcouteursMarketplace {
  private readonly bus = inject(BusEvenements);
  private readonly prestations = inject(Prestations);
  private readonly profils = inject(Profils);
  private readonly documents = inject(DocumentsClient);
  private readonly comptes = inject(Comptes);
  private readonly mkt = inject(EtatMarketplaceService);
  private demarre = false;

  demarrer(): void {
    if (this.demarre) return;
    this.demarre = true;

    // Le CRM déclare le rendez-vous terminé : la prestation passe à « réalisée » (si elle est acceptée).
    this.bus.abonner('RendezVousTermine', (e) => {
      const p = this.prestations.parId(e.demandeId);
      if (p?.statut === 'acceptee') this.prestations.changerStatut(p.id, 'realisee', 'pro', e.proCompteId);
    });
    this.bus.abonner('RendezVousAnnule', (e) => {
      const p = this.prestations.parId(e.demandeId);
      if (p?.statut === 'acceptee') this.prestations.changerStatut(p.id, 'annulee', 'pro', e.proCompteId);
    });
    this.bus.abonner('DevisEnvoye', (e) => this.documents.recevoir(e.document));
    this.bus.abonner('FactureEmise', (e) => this.documents.recevoir(e.document));
    this.bus.abonner('FactureEncaissee', (e) => this.documents.majStatut(e.factureId, 'encaissee'));
    this.bus.abonner('CompteCree', (e) => {
      const c = this.comptes.parId(e.compteId);
      if (c && e.role === 'pro') this.profils.creerProfilSiAbsent(c);
    });
    // Compte supprimé : son profil disparaît ; ses avis restent anonymes (l'avis appartient à l'historique de la prestation).
    this.bus.abonner('CompteSupprime', (e) => {
      this.mkt.modifier((m) => ({
        ...m,
        profils: m.profils.map((p) => (p.compteId === e.compteId ? { ...p, retire: true, photos: [], description: '' } : p)),
        documentsRecus: m.documentsRecus.filter((d) => d.clientCompteId !== e.compteId),
      }));
    });

    this.comptes.ajouterContributeurExport((compteId) => {
      const m = this.mkt.etat();
      return {
        marketplace: {
          profil: m.profils.find((p) => p.compteId === compteId) ?? null,
          prestations: m.prestations.filter((p) => p.clientCompteId === compteId || p.proCompteId === compteId),
          avisDonnes: m.avis.filter((a) => a.clientCompteId === compteId),
          avisRecus: m.avis.filter((a) => a.proCompteId === compteId),
          signalementsEnvoyes: m.signalements.filter((s) => s.auteurCompteId === compteId),
          documentsRecus: m.documentsRecus.filter((d) => d.clientCompteId === compteId),
        },
      };
    });
  }
}
