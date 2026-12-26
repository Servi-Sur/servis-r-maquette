import { computed, inject, Injectable } from '@angular/core';
import { BusEvenements } from '../../socle/bus.service';
import { DocumentPartage } from '../../socle/evenements';
import { EtatMarketplaceService } from '../etat-marketplace';
import { verifierCommentaire } from '../regles/devis-client';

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

  /** Version suivante reçue pour ce devis, s'il a été remplacé (R19). */
  remplacant(devisId: string): DocumentPartage | undefined {
    return this.tous().find((d) => d.remplaceId === devisId);
  }

  /** Seule la dernière version envoyée attend une réponse : une ancienne version ne peut pas être acceptée. */
  attendReponse(d: DocumentPartage): boolean {
    return d.type === 'devis' && d.statut === 'envoye' && !this.remplacant(d.id);
  }

  repondreDevis(devisId: string, clientCompteId: string, accepte: boolean): string | null {
    const d = this.tous().find((x) => x.id === devisId && x.type === 'devis');
    if (!d || d.clientCompteId !== clientCompteId) return 'Ce devis ne vous concerne pas.';
    if (this.remplacant(devisId)) return 'Cette version a été remplacée : répondez à la dernière version.';
    if (d.statut !== 'envoye') return 'Vous avez déjà répondu à ce devis.';
    this.majStatut(devisId, accepte ? 'accepte' : 'refuse');
    this.bus.publier({ type: accepte ? 'DevisAccepte' : 'DevisRefuse', devisId, proCompteId: d.proCompteId, clientCompteId });
    return null;
  }

  /** R19 : demande de modification avec commentaire obligatoire. Le professionnel enverra une nouvelle version. */
  demanderModification(devisId: string, clientCompteId: string, commentaire: string): string | null {
    const d = this.tous().find((x) => x.id === devisId && x.type === 'devis');
    if (!d || d.clientCompteId !== clientCompteId) return 'Ce devis ne vous concerne pas.';
    const err = verifierCommentaire(commentaire);
    if (err) return err;
    if (!this.attendReponse(d)) return 'Vous avez déjà répondu à ce devis.';
    this.majStatut(devisId, 'modification_demandee');
    this.bus.publier({ type: 'ModificationDemandee', devisId, proCompteId: d.proCompteId, clientCompteId, commentaire: commentaire.trim() });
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
