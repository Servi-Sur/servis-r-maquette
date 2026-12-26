import { inject, Injectable } from '@angular/core';
import { BusEvenements } from '../socle/bus.service';
import { Comptes } from '../socle/comptes.service';
import { EtatMarketplaceService } from './etat-marketplace';
import { NatureEtape } from './modeles';
import { DocumentsClient } from './services/documents-client.service';
import { Messagerie } from './services/messagerie.service';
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
  private readonly messagerie = inject(Messagerie);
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
    // FP14, R16 : les demandes et les devis apparaissent dans la conversation du client et du professionnel.
    const etapeDemande = (nature: NatureEtape) => (e: { demandeId: string; proCompteId: string; clientCompteId: string }) => {
      const p = this.prestations.parId(e.demandeId);
      this.messagerie.ajouterEtape(e.clientCompteId, e.proCompteId, { nature, cible: { type: 'demande', id: e.demandeId }, detail: p?.besoin ?? '' });
    };
    this.bus.abonner('DemandeEnvoyee', etapeDemande('demande_envoyee'));
    this.bus.abonner('DemandeAcceptee', (e) => etapeDemande('demande_acceptee')({ ...e, clientCompteId: e.client.compteId }));
    this.bus.abonner('DemandeRefusee', etapeDemande('demande_refusee'));
    this.bus.abonner('DemandeAnnulee', etapeDemande('demande_annulee'));
    this.bus.abonner('PrestationConfirmee', etapeDemande('prestation_confirmee'));
    const etapeDevis = (nature: NatureEtape) => (e: { devisId: string; proCompteId: string; clientCompteId: string }) => {
      const d = this.documents.tous().find((x) => x.id === e.devisId);
      this.messagerie.ajouterEtape(e.clientCompteId, e.proCompteId, { nature, cible: { type: 'devis', id: e.devisId }, detail: d ? libelleDevis(d.numero, d.version) : 'devis' });
    };
    this.bus.abonner('DevisEnvoye', (e) => etapeDevis('devis_envoye')({ devisId: e.document.id, proCompteId: e.document.proCompteId, clientCompteId: e.document.clientCompteId }));
    this.bus.abonner('ModificationDemandee', etapeDevis('modification_demandee'));
    this.bus.abonner('DevisAccepte', etapeDevis('devis_accepte'));
    this.bus.abonner('DevisRefuse', etapeDevis('devis_refuse'));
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
        // Ses conversations disparaissent, sauf celles qui sont signalées (gardées pour la modération).
        conversations: m.conversations.filter(
          (c) => (c.clientCompteId !== e.compteId && c.proCompteId !== e.compteId) || m.signalements.some((s) => s.cible.type === 'conversation' && s.cible.id === c.id),
        ),
        preferencesRelance: m.preferencesRelance.filter((p) => p.compteId !== e.compteId),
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
          conversations: m.conversations.filter((c) => c.clientCompteId === compteId || c.proCompteId === compteId),
          preferenceRelance: m.preferencesRelance.find((p) => p.compteId === compteId) ?? null,
        },
      };
    });
  }
}

export function libelleDevis(numero: string, version?: number): string {
  return (version ?? 1) > 1 ? `${numero}, version ${version}` : numero;
}
