import { computed, inject, Injectable } from '@angular/core';
import { BusEvenements } from '../../socle/bus.service';
import { Communication } from '../../socle/communication.service';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { EtatMarketplaceService } from '../etat-marketplace';
import { Avis } from '../modeles';
import { verifierAvis } from '../regles/reputation';

const RAISONS = {
  non_confirmee: "Confirmez d'abord la prestation : l'avis n'est possible qu'après confirmation.",
  deja_note: 'Vous avez déjà donné votre avis sur cette prestation.',
  pas_votre_prestation: 'Cette prestation ne vous concerne pas.',
  note_invalide: 'Choisissez une note de 1 à 5.',
} as const;

/** Avis et droit de réponse (FP6, R5, FA12). */
@Injectable({ providedIn: 'root' })
export class AvisService {
  private readonly mkt = inject(EtatMarketplaceService);
  private readonly bus = inject(BusEvenements);
  private readonly com = inject(Communication);
  private readonly comptes = inject(Comptes);
  private readonly horloge = inject(Horloge);

  readonly tous = computed(() => this.mkt.etat().avis);

  duPro(proCompteId: string): Avis[] {
    return this.tous()
      .filter((a) => a.proCompteId === proCompteId && !a.retire)
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  dePrestation(prestationId: string): Avis | undefined {
    return this.tous().find((a) => a.prestationId === prestationId);
  }

  publier(prestationId: string, clientCompteId: string, note: number, commentaire: string): { ok: true } | { ok: false; raison: string } {
    const p = this.mkt.etat().prestations.find((x) => x.id === prestationId);
    const v = verifierAvis(p, this.tous(), clientCompteId, note);
    if (!v.ok) return { ok: false, raison: RAISONS[v.raison] };
    const avis: Avis = {
      id: this.mkt.id('avis'),
      prestationId,
      proCompteId: p!.proCompteId,
      clientCompteId,
      note,
      commentaire: commentaire.trim() || undefined,
      date: this.horloge.maintenant(),
      retire: false,
    };
    this.mkt.modifier((e) => ({ ...e, avis: [...e.avis, avis] }));
    this.com.notifier(avis.proCompteId, `${this.comptes.nom(clientCompteId)} vous a donné ${note} sur 5.`, '/espace-pro/avis');
    this.bus.publier({ type: 'AvisPublie', demandeId: prestationId, proCompteId: avis.proCompteId, note });
    return { ok: true };
  }

  /** Le professionnel répond une fois ; il ne peut ni modifier ni supprimer l'avis. */
  repondre(avisId: string, proCompteId: string, texte: string): string | null {
    const a = this.tous().find((x) => x.id === avisId);
    if (!a || a.proCompteId !== proCompteId) return 'Cet avis ne vous concerne pas.';
    if (a.reponse) return 'Vous avez déjà répondu à cet avis.';
    if (texte.trim().length < 2) return 'Écrivez votre réponse.';
    const reponse = { texte: texte.trim(), date: this.horloge.maintenant() };
    this.mkt.modifier((e) => ({ ...e, avis: e.avis.map((x) => (x.id === avisId ? { ...x, reponse } : x)) }));
    return null;
  }
}
