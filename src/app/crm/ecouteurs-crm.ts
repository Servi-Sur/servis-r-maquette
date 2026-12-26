import { inject, Injectable } from '@angular/core';
import { BusEvenements } from '../socle/bus.service';
import { Comptes } from '../socle/comptes.service';
import { EtatCrmService } from './etat-crm';
import { Crm } from './services/crm.service';

/** Réactions du CRM aux événements venus de la marketplace et du socle. */
@Injectable({ providedIn: 'root' })
export class EcouteursCrm {
  private readonly bus = inject(BusEvenements);
  private readonly crm = inject(Crm);
  private readonly etat = inject(EtatCrmService);
  private readonly comptes = inject(Comptes);
  private demarre = false;

  demarrer(): void {
    if (this.demarre) return;
    this.demarre = true;

    this.bus.abonner('DemandeAcceptee', (e) => this.crm.integrer(e));
    this.bus.abonner('DemandeAnnulee', (e) => this.crm.majRdvDeDemande(e.demandeId, 'annule'));
    this.bus.abonner('PrestationRealisee', (e) => this.crm.majRdvDeDemande(e.demandeId, 'termine'));
    this.bus.abonner('PrestationConfirmee', (e) => this.crm.majRdvDeDemande(e.demandeId, 'termine'));
    this.bus.abonner('DevisAccepte', (e) => this.crm.repondreDevis(e.devisId, true, 'client'));
    this.bus.abonner('DevisRefuse', (e) => this.crm.repondreDevis(e.devisId, false, 'client'));
    this.bus.abonner('ModificationDemandee', (e) => this.crm.recevoirModification(e.devisId, e.commentaire, 'client'));
    this.bus.abonner('HorlogeAvancee', () => this.crm.verifierRappels());
    // Le client supprime son compte : les fiches des professionnels restent les leurs (R7), mais le lien au compte est retiré.
    this.bus.abonner('CompteSupprime', (e) => {
      this.etat.modifier((c) => ({
        ...c,
        fiches: c.fiches.map((f) => (f.clientCompteId === e.compteId ? { ...f, clientCompteId: undefined } : f)),
      }));
    });

    this.comptes.ajouterContributeurExport((compteId) => {
      const c = this.etat.etat();
      const mine = <T extends { proCompteId: string }>(l: T[]) => l.filter((x) => x.proCompteId === compteId);
      if (this.comptes.parId(compteId)?.role !== 'pro') return {};
      return {
        crm: {
          fichesClients: mine(c.fiches),
          rendezVous: mine(c.rendezVous),
          devis: mine(c.devis),
          factures: mine(c.factures),
        },
      };
    });

    this.crm.verifierRappels();
  }
}
