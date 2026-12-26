import { computed, inject, Injectable } from '@angular/core';
import { Communication } from '../../socle/communication.service';
import { Comptes } from '../../socle/comptes.service';
import { EtatSocleService } from '../../socle/etat-socle';
import { Horloge } from '../../socle/horloge.service';
import { EtatMarketplaceService } from '../etat-marketplace';
import { CibleSignalement, Signalement } from '../modeles';
import { motifValide, photosEnDouble } from '../regles/moderation';
import { Profils } from './profils.service';

export type TraitementSignalement = 'retirer' | 'suspendre' | 'classer';

/** Vérification des professionnels (FP11), signalements (FP12), doublons (FA11). */
@Injectable({ providedIn: 'root' })
export class Moderation {
  private readonly mkt = inject(EtatMarketplaceService);
  private readonly socle = inject(EtatSocleService);
  private readonly profils = inject(Profils);
  private readonly comptes = inject(Comptes);
  private readonly com = inject(Communication);
  private readonly horloge = inject(Horloge);

  readonly signalements = computed(() => [...this.mkt.etat().signalements].sort((a, b) => b.date.localeCompare(a.date)));
  readonly signalementsOuverts = computed(() => this.signalements().filter((s) => s.statut === 'ouvert'));
  readonly dossiersEnAttente = computed(() =>
    this.profils
      .vues()
      .filter((v) => v.profil.dossier.statut === 'en_attente')
      .sort((a, b) => (a.profil.dossier.soumisLe ?? '').localeCompare(b.profil.dossier.soumisLe ?? '')),
  );
  readonly dossiersTraites = computed(() =>
    this.profils.vues().filter((v) => v.profil.dossier.statut === 'valide' || v.profil.dossier.statut === 'refuse'),
  );

  readonly alertesPhotos = computed(() => photosEnDouble(this.mkt.etat().profils));
  readonly tentativesDoublon = computed(() => this.socle.etat().tentativesDoublon);

  validerDossier(proCompteId: string, adminId: string): string | null {
    return this.decider(proCompteId, adminId, 'valide');
  }

  refuserDossier(proCompteId: string, adminId: string, motif: string): string | null {
    if (!motifValide(motif)) return 'Le motif du refus est obligatoire (5 caractères au moins).';
    return this.decider(proCompteId, adminId, 'refuse', motif.trim());
  }

  private decider(proCompteId: string, adminId: string, decision: 'valide' | 'refuse', motif?: string): string | null {
    const v = this.profils.vue(proCompteId);
    if (!v || v.profil.dossier.statut !== 'en_attente') return "Ce dossier n'est pas en attente.";
    const date = this.horloge.maintenant();
    this.profils.majProfil(proCompteId, (p) => ({
      ...p,
      dossier: { ...p.dossier, statut: decision, historique: [...p.dossier.historique, { date, decision, motif, par: adminId }] },
    }));
    const texte =
      decision === 'valide'
        ? 'Votre dossier est validé. Le badge « vérifié » apparaît sur votre fiche.'
        : `Votre dossier est refusé. Motif : ${motif}`;
    this.com.notifier(proCompteId, texte, '/espace-pro/verification');
    this.com.envoyer({ canal: 'whatsapp', a: v.compte.telephone, objet: 'Vérification de votre dossier', corps: `Servisûr : ${texte}` });
    return null;
  }

  /** FP12 : signalement en 2 actions (bouton « Signaler », puis choix du motif). */
  signaler(cible: CibleSignalement, motif: string, auteurCompteId: string): void {
    const s: Signalement = {
      id: this.mkt.id('sig'),
      cible,
      motif,
      auteurCompteId,
      date: this.horloge.maintenant(),
      statut: 'ouvert',
    };
    this.mkt.modifier((e) => ({ ...e, signalements: [...e.signalements, s] }));
  }

  /** Compte visé par un signalement : le professionnel du profil, l'auteur de l'avis, ou l'interlocuteur de la conversation. */
  compteVise(s: Signalement): string | undefined {
    if (s.cible.type === 'profil') return s.cible.id;
    if (s.cible.type === 'conversation') {
      const id = s.cible.id;
      const c = this.mkt.etat().conversations.find((x) => x.id === id);
      if (!c) return undefined;
      return c.clientCompteId === s.auteurCompteId ? c.proCompteId : c.clientCompteId;
    }
    const avisId = s.cible.id;
    return this.mkt.etat().avis.find((a) => a.id === avisId)?.clientCompteId;
  }

  traiter(signalementId: string, action: TraitementSignalement, adminId: string, commentaire: string): string | null {
    const s = this.mkt.etat().signalements.find((x) => x.id === signalementId);
    if (!s || s.statut !== 'ouvert') return 'Ce signalement est déjà traité.';
    const date = this.horloge.maintenant();
    // R20 : un message envoyé ne se supprime pas ; pour une conversation, on suspend ou on classe.
    if (action === 'retirer' && s.cible.type === 'conversation') return 'Une conversation ne se retire pas : suspendez le compte ou classez.';
    if (action === 'retirer') {
      if (s.cible.type === 'profil') {
        const id = s.cible.id;
        this.profils.majProfil(id, (p) => ({ ...p, retire: true }));
      } else if (s.cible.type === 'avis') {
        const id = s.cible.id;
        this.mkt.modifier((e) => ({ ...e, avis: e.avis.map((a) => (a.id === id ? { ...a, retire: true } : a)) }));
      }
    }
    if (action === 'suspendre') {
      const vise = this.compteVise(s);
      if (vise) this.comptes.suspendre(vise);
    }
    const statut = action === 'retirer' ? 'contenu_retire' : action === 'suspendre' ? 'compte_suspendu' : 'classe';
    this.mkt.modifier((e) => ({
      ...e,
      signalements: e.signalements.map((x) =>
        x.id === signalementId ? { ...x, statut, traitement: { date, par: adminId, commentaire: commentaire.trim() || undefined } } : x,
      ),
    }));
    this.com.notifier(s.auteurCompteId, 'Votre signalement a été traité. Merci de nous avoir prévenus.');
    return null;
  }
}
