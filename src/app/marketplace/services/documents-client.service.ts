import { computed, inject, Injectable } from '@angular/core';
import { BusEvenements } from '../../socle/bus.service';
import { DocumentPartage } from '../../socle/evenements';
import { EtatMarketplaceService } from '../etat-marketplace';

/**
 * Devis et factures vus par le client qui a un compte. Ce sont des copies reçues
 * par événement depuis le CRM : la marketplace ne lit jamais les tables du CRM.
 */
@Injectable({ providedIn: 'root' })
export class DocumentsClient {
  private readonly mkt = inject(EtatMarketplaceService);
  private readonly bus = inject(BusEvenements);

  readonly tous = computed(() => this.mkt.etat().documentsRecus);

  duClient(clientCompteId: string): DocumentPartage[] {
    return this.tous()
      .filter((d) => d.clientCompteId === clientCompteId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  repondreDevis(devisId: string, clientCompteId: string, accepte: boolean): string | null {
    const d = this.tous().find((x) => x.id === devisId && x.type === 'devis');
    if (!d || d.clientCompteId !== clientCompteId) return 'Ce devis ne vous concerne pas.';
    if (d.statut !== 'envoye') return 'Vous avez déjà répondu à ce devis.';
    this.majStatut(devisId, accepte ? 'accepte' : 'refuse');
    this.bus.publier({
      type: accepte ? 'DevisAccepteParClient' : 'DevisRefuseParClient',
      devisId,
      proCompteId: d.proCompteId,
      clientCompteId,
    });
    return null;
  }

  recevoir(doc: DocumentPartage): void {
    this.mkt.modifier((e) => ({
      ...e,
      documentsRecus: [...e.documentsRecus.filter((x) => x.id !== doc.id), doc],
    }));
  }

  majStatut(id: string, statut: string): void {
    this.mkt.modifier((e) => ({
      ...e,
      documentsRecus: e.documentsRecus.map((x) => (x.id === id ? { ...x, statut } : x)),
    }));
  }
}
