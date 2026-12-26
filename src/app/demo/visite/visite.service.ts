import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Crm } from '../../crm/services/crm.service';
import { AvisService } from '../../marketplace/services/avis.service';
import { DocumentsClient } from '../../marketplace/services/documents-client.service';
import { PhotoJointe } from '../../marketplace/modeles';
import { idConversation } from '../../marketplace/regles/messagerie';
import { Messagerie } from '../../marketplace/services/messagerie.service';
import { Moderation } from '../../marketplace/services/moderation.service';
import { Profils } from '../../marketplace/services/profils.service';
import { Prestations } from '../../marketplace/services/prestations.service';
import { Horloge } from '../../socle/horloge.service';
import { Reseau } from '../../socle/reseau.service';
import { Store } from '../../socle/store';
import { ajouterHeures, ajouterJours, jourDe } from '../../socle/temps';
import { Retours } from '../../socle/ui/retours.service';
import { Demo, RoleDemo } from '../demo.service';
import { ID_ADMIN, ID_CLIENT_DEMO, ID_PRO_A } from '../donnees/personnes';

interface Contexte {
  demandeId?: string;
  ficheId?: string;
  devisId?: string;
  devisV2Id?: string;
  conversationId?: string;
  factureId?: string;
  noteAvant?: string;
  noteApres?: string;
  clientHorsLigne?: string;
}

export interface EtapeVisite {
  titre: string;
  role: RoleDemo;
  route: (c: Contexte) => string;
  /** Texte affiché une fois l'étape atteinte. */
  texte: (c: Contexte) => string;
  /** Vraie action, exécutée une seule fois quand on atteint l'étape en avançant. Renvoie un message d'erreur ou null. */
  action?: (c: Contexte) => string | null;
  panneau?: 'envoi' | 'journal' | null;
}

const CLE_DEMANDE = 'visite-guidee-demande';
const CLE_MESSAGE_1 = 'visite-guidee-message-1';
const CLE_MESSAGE_2 = 'visite-guidee-message-2';
const PHOTO_VISITE: PhotoJointe = { id: 'ph-visite', source: 'exemple', nom: 'prise-abimee' };
const CLE_DEVIS = 'visite-guidee-devis';
const CLE_CLIENT = 'visite-guidee-client-hors-ligne';
const DOSSIER_A_VALIDER = 'pro-8';
const SIGNALEMENT_A_TRAITER = 'sig-4';

/** Visite guidée en 11 étapes, sur un jeu de démo propre, avec de vraies actions. */
@Injectable({ providedIn: 'root' })
export class Visite {
  private readonly store = inject(Store);
  private readonly demo = inject(Demo);
  private readonly router = inject(Router);
  private readonly retours = inject(Retours);
  private readonly prestations = inject(Prestations);
  private readonly crm = inject(Crm);
  private readonly avis = inject(AvisService);
  private readonly horloge = inject(Horloge);
  private readonly reseau = inject(Reseau);
  private readonly moderation = inject(Moderation);
  private readonly documentsClient = inject(DocumentsClient);
  private readonly profils = inject(Profils);
  private readonly messagerie = inject(Messagerie);

  readonly index = signal(-1);
  readonly active = computed(() => this.index() >= 0);
  readonly contexte = signal<Contexte>({});
  private faites = new Set<number>();
  private sauvegarde: string | null = null;

  readonly etapes: EtapeVisite[] = [
    {
      titre: 'Le client cherche un électricien et compare',
      role: 'client',
      route: () => '/recherche?metier=electricien&commune=Lemba',
      texte: () =>
        'Mireille Kabongo habite Lemba. Les électriciens de sa commune viennent en premier, puis ceux des communes voisines. Badge, note, nombre d\'avis et de prestations confirmées sont visibles dès la liste pour comparer.',
    },
    {
      titre: 'Elle écrit à l\'électricien et joint une photo',
      role: 'client',
      action: (c) => {
        c.noteAvant = this.note();
        const m1 = this.messagerie.envoyer(ID_CLIENT_DEMO, ID_PRO_A, 'client', 'Bonjour, deux prises du salon chauffent et l\'une a noirci. Voici une photo.', [PHOTO_VISITE], CLE_MESSAGE_1);
        if (!m1.ok) return m1.raison;
        const m2 = this.messagerie.envoyer(ID_CLIENT_DEMO, ID_PRO_A, 'pro', 'Bonjour Madame. Ne branchez plus rien sur cette prise. Je peux passer après-demain à 10 h ; comptez environ 40 000 FC, le devis précisera.', [], CLE_MESSAGE_2);
        if (!m2.ok) return m2.raison;
        c.conversationId = idConversation(ID_CLIENT_DEMO, ID_PRO_A);
        return null;
      },
      route: (c) => `/messages/${c.conversationId}`,
      texte: () =>
        'Depuis la fiche de Patrick Mbuyi, Mireille appuie sur « Contacter ». Elle décrit le problème avec une photo ; il répond et propose une date et une idée du prix. Discuter d\'abord est conseillé, pas obligatoire. Un message envoyé ne se modifie pas.',
    },
    {
      titre: 'Depuis la conversation, elle envoie sa demande',
      role: 'client',
      action: (c) => {
        const date = `${jourDe(ajouterJours(this.horloge.maintenant(), 2))}T10:00`;
        const r = this.prestations.envoyerDemande(
          ID_CLIENT_DEMO,
          { proCompteId: ID_PRO_A, metier: 'electricien', besoin: 'Prises qui chauffent dans le salon', datePrevue: date, commune: 'Lemba', quartier: 'Salongo', repere: 'Près de l\'école primaire', photos: [PHOTO_VISITE] },
          CLE_DEMANDE,
        );
        if (!r.ok) return r.raison;
        c.demandeId = this.prestations.toutes().find((p) => p.cleEnvoi === CLE_DEMANDE)?.id;
        return c.demandeId ? null : 'La demande n\'a pas été créée.';
      },
      route: (c) => `/mes-demandes/${c.demandeId}`,
      texte: () =>
        '« Envoyer ma demande » ouvre le formulaire, qui reprend la photo de la discussion ; Mireille choisit la date convenue et vérifie avant d\'envoyer. La demande est « Envoyée » et l\'étape apparaît dans la conversation. Le numéro de Patrick reste masqué tant qu\'il n\'a pas accepté.',
    },
    {
      titre: 'Le professionnel A accepte : le CRM réagit',
      role: 'proA',
      action: (c) => {
        const r = this.prestations.changerStatut(c.demandeId!, 'acceptee', 'pro', ID_PRO_A);
        if (!r.ok) return r.raison;
        c.ficheId = this.crm.ficheDeDemande(c.demandeId!)?.id;
        return c.ficheId ? null : 'La fiche client n\'a pas été créée.';
      },
      route: (c) => `/espace-pro/demandes/${c.demandeId}`,
      panneau: 'journal',
      texte: () =>
        '« Acceptée » veut dire que Patrick prend la demande et la date ; l\'accord sur le prix viendra du devis. La marketplace publie « demande acceptée ». Le CRM l\'écoute : il crée la fiche client et le rendez-vous à la date de la demande, sans ressaisie. Le journal, à droite, montre l\'échange.',
    },
    {
      titre: 'Relancer sur WhatsApp',
      role: 'proA',
      route: (c) => `/espace-pro/messages/${c.conversationId}/relance`,
      panneau: null,
      texte: () =>
        'La demande étant acceptée, chacun peut relancer l\'autre sur WhatsApp. L\'écran WhatsApp est simulé : message prérempli et modifiable, avec un lien vers la conversation qui demande de se connecter. L\'aperçu du lien ne montre rien de la discussion. Avant l\'acceptation, la relance n\'est possible que si le destinataire l\'a autorisée dans son profil.',
    },
    {
      titre: 'Devis envoyé : le client demande une modification',
      role: 'client',
      action: (c) => {
        this.demo.changerRole('proA', false);
        const r = this.crm.enregistrerDevis(
          {
            ficheId: c.ficheId!,
            objet: 'Remplacement de prises et contrôle du circuit',
            devise: 'CDF',
            lignes: [
              { libelle: 'Prise murale en saillie', quantite: 3, prixUnitaire: 8000 },
              { libelle: 'Main-d\'œuvre', quantite: 1, prixUnitaire: 30000 },
            ],
          },
          true,
          CLE_DEVIS,
        );
        this.demo.changerRole('client', false);
        if (!r.ok) return r.raison;
        c.devisId = this.crm.devisParCle(CLE_DEVIS)?.id;
        if (!c.devisId) return 'Le devis n\'a pas été enregistré.';
        return this.documentsClient.demanderModification(c.devisId, ID_CLIENT_DEMO, 'Je préfère des prises encastrées, sans câble visible au mur.');
      },
      route: (c) => `/mes-documents?devis=${c.devisId}`,
      panneau: 'journal',
      texte: () =>
        'Patrick envoie un devis numéroté ; il arrive dans l\'espace de Mireille et dans la conversation. Elle peut l\'accepter, le refuser ou demander une modification : le commentaire est obligatoire. L\'événement « modification demandée » part vers le CRM (journal).',
    },
    {
      titre: 'Nouvelle version acceptée, facture, encaissement',
      role: 'proA',
      action: (c) => {
        const v = this.crm.creerNouvelleVersion(c.devisId!);
        if (!v.ok) return v.raison;
        c.devisV2Id = v.devis.id;
        const err =
          this.crm.modifierDevis(v.devis.id, {
            ficheId: v.devis.ficheId, objet: v.devis.objet, devise: v.devis.devise,
            lignes: [
              { libelle: 'Prise murale encastrée', quantite: 3, prixUnitaire: 9500 },
              { libelle: 'Main-d\'œuvre (saignée et rebouchage)', quantite: 1, prixUnitaire: 35000 },
            ],
          }) ?? this.crm.envoyerDevis(v.devis.id);
        if (err) return err;
        const reponse = this.documentsClient.repondreDevis(v.devis.id, ID_CLIENT_DEMO, true);
        if (reponse) return reponse;
        const f = this.crm.facturerDevis(v.devis.id);
        if (!f.ok) return f.raison;
        c.factureId = f.facture.id;
        return this.crm.declarerEncaissement(f.facture.id);
      },
      route: (c) => `/espace-pro/devis/${c.devisId}`,
      panneau: 'journal',
      texte: () =>
        'Patrick crée la version 2 (même numéro), l\'ajuste et l\'envoie ; Mireille l\'accepte : c\'est l\'accord sur le prix. La version 1, affichée ici, reste consultable en lecture seule et ne peut plus être acceptée. Le devis accepté devient une facture sans ressaisie, et Patrick déclare l\'encaissement.',
    },
    {
      titre: 'La date passe : réalisée, confirmée, notée',
      role: 'client',
      action: (c) => {
        const p = this.prestations.parId(c.demandeId!);
        if (!p) return 'Demande introuvable.';
        this.horloge.allerA(ajouterHeures(p.datePrevue, 2));
        const r = this.prestations.changerStatut(p.id, 'realisee', 'pro', ID_PRO_A);
        if (!r.ok) return r.raison;
        const conf = this.prestations.changerStatut(p.id, 'confirmee', 'client', ID_CLIENT_DEMO);
        if (!conf.ok) return conf.raison;
        const a = this.avis.publier(p.id, ID_CLIENT_DEMO, 4, 'Bon travail, prises encastrées et circuit vérifié. Arrivé avec une heure de retard.');
        if (!a.ok) return a.raison;
        c.noteApres = this.note();
        return null;
      },
      route: () => '/professionnels/pro-a',
      panneau: null,
      texte: (c) =>
        `L'horloge a avancé au jour du rendez-vous. Le professionnel déclare la prestation réalisée, la cliente la confirme et laisse un avis (4 sur 5). La note de Patrick Mbuyi passe de ${c.noteAvant ?? '?'} à ${c.noteApres ?? '?'}. La conversation reste ouverte à chaque étape.`,
    },
    {
      titre: 'Le professionnel B tente d\'ouvrir cette fiche',
      role: 'proB',
      route: (c) => `/espace-pro/clients/${c.ficheId}`,
      texte: () =>
        'Grâce Nsimba ouvre l\'adresse de la fiche client de Patrick Mbuyi : accès refusé. Il en va de même pour la conversation de Patrick avec Mireille. Une fiche client appartient à un seul professionnel ; le même client peut avoir une fiche chez chacun, indépendante.',
    },
    {
      titre: 'Le réseau est coupé pendant une saisie',
      role: 'proA',
      action: (c) => {
        this.reseau.couper();
        const saisie = { nom: 'Atelier Mama Nsona', telephone: '+243 000 000 777', commune: 'Limete' as const, accord: true };
        // Le professionnel appuie deux fois sur « Ajouter le client » : une seule action attend.
        const r1 = this.crm.ajouterClient(saisie, CLE_CLIENT);
        const r2 = this.crm.ajouterClient(saisie, CLE_CLIENT);
        if (!r1.ok || !r2.ok) return 'La saisie a été refusée.';
        c.clientHorsLigne = saisie.nom;
        return null;
      },
      route: () => '/espace-pro/clients',
      texte: (c) =>
        `Le réseau est coupé (voir la barre de démo : « 1 en attente »). Le professionnel a ajouté « ${c.clientHorsLigne ?? ''} » et appuyé deux fois : la saisie est gardée et une seule action attend. Un message écrit hors réseau attend de la même façon. À l'étape suivante, le réseau revient et l'action part une seule fois.`,
    },
    {
      titre: 'L\'administrateur valide un dossier et traite une conversation signalée',
      role: 'admin',
      action: () => {
        if (!this.reseau.enLigne()) this.reseau.retablir();
        const d = this.moderation.validerDossier(DOSSIER_A_VALIDER, ID_ADMIN);
        if (d) return d;
        return this.moderation.traiter(SIGNALEMENT_A_TRAITER, 'suspendre', ID_ADMIN, 'Demande d\'argent d\'avance dans la conversation.');
      },
      route: () => `/admin/signalements/${SIGNALEMENT_A_TRAITER}`,
      texte: (c) => {
        const n = this.crm.etat().fiches.filter((f) => f.nom === c.clientHorsLigne).length;
        return `Le réseau est revenu : « ${c.clientHorsLigne ?? ''} » a été créé ${n === 1 ? 'une seule fois' : `${n} fois`}. L'administrateur a validé le dossier de Trésor Mpia (badge vérifié). Il n'a aucune liste des conversations : il a lu celle-ci parce qu'elle était signalée (demande d'argent d'avance), et a suspendu le compte. Fin de la visite : la page Couverture liste toutes les fonctions.`;
      },
    },
  ];

  private note(): string {
    return this.profils.vue(ID_PRO_A)?.reputation.note?.toLocaleString('fr-FR', { minimumFractionDigits: 1 }) ?? 'sans note';
  }

  readonly etape = computed(() => (this.active() ? this.etapes[this.index()] : null));

  async demarrer(): Promise<void> {
    if (this.active()) return;
    const ok = await this.retours.confirmer({
      titre: 'Démarrer la visite guidée ?',
      message:
        'La visite repart du jeu de démo et fait les vraies actions de l\'application (11 étapes, moins de 6 minutes). Votre état actuel est mis de côté : vous pourrez le retrouver à la fin.',
      confirmer: 'Démarrer',
    });
    if (!ok) return;
    this.sauvegarde = this.store.instantane();
    this.demo.reinitialiser();
    this.faites = new Set();
    this.contexte.set({});
    this.aller(0);
  }

  suivant(): void {
    const i = this.index();
    if (i < 0) return;
    if (i === this.etapes.length - 1) {
      void this.quitter();
      return;
    }
    this.aller(i + 1);
  }

  precedent(): void {
    const i = this.index();
    if (i > 0) this.aller(i - 1);
  }

  private aller(i: number): void {
    const e = this.etapes[i];
    const c = { ...this.contexte() };
    this.demo.changerRole(e.role, false);
    if (e.action && !this.faites.has(i)) {
      const erreur = e.action(c);
      if (erreur) {
        this.retours.afficher(`La visite n'a pas pu faire cette étape : ${erreur}`, 'erreur');
        return;
      }
      this.faites.add(i);
      this.contexte.set(c);
    }
    this.demo.panneau.set(e.panneau ?? null);
    this.index.set(i);
    void this.router.navigateByUrl(e.route(c));
  }

  async quitter(): Promise<void> {
    const sauvegarde = this.sauvegarde;
    this.index.set(-1);
    this.demo.panneau.set(null);
    if (!sauvegarde) return;
    const restaurer = await this.retours.confirmer({
      titre: 'Fin de la visite',
      message: 'Revenir à l\'état d\'avant la visite, ou garder les données de la visite ?',
      confirmer: 'Revenir à l\'état d\'avant',
      annuler: 'Garder la visite',
    });
    this.sauvegarde = null;
    if (restaurer) {
      this.store.restaurer(sauvegarde);
      this.crm.derniereIntegration.set(null);
      void this.router.navigateByUrl('/');
      this.retours.afficher('État d\'avant la visite restauré.');
    }
  }

  /** Utilisé par « Réinitialiser » : la visite s'arrête et l'état mis de côté est abandonné. */
  arreterSansRestaurer(): void {
    this.index.set(-1);
    this.sauvegarde = null;
  }
}
