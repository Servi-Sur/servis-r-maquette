import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Demo, RoleDemo } from '../demo.service';

type Statut = 'montree' | 'simulee' | 'non_applicable';

interface Lien {
  libelle: string;
  role: RoleDemo;
  route: string;
}

interface Ligne {
  code: string;
  intitule: string;
  statut: Statut;
  detail: string;
  liens: Lien[];
}

const LIBELLE_STATUT: Record<Statut, string> = {
  montree: 'Montrée',
  simulee: 'Simulée',
  non_applicable: 'Non applicable',
};

const L = (libelle: string, role: RoleDemo, route: string): Lien => ({ libelle, role, route });

const FONCTIONS: Ligne[] = [
  { code: 'FP1', intitule: 'Trouver un professionnel adapté, près de chez soi', statut: 'montree', detail: 'Recherche par métier et commune, tri par proximité (même commune, zones, communes voisines). Pas de carte ni de GPS dans la maquette.',
    liens: [L('Accueil', 'visiteur', '/'), L('Électriciens près de Lemba', 'client', '/recherche?metier=electricien&commune=Lemba')] },
  { code: 'FP2', intitule: 'Présenter son savoir-faire', statut: 'montree', detail: 'Fiche publique avec métiers, zones, tarifs indicatifs, disponibilités et réalisations ; modifiable par le professionnel.',
    liens: [L('Fiche publique de Patrick Mbuyi', 'visiteur', '/professionnels/pro-a'), L('Modifier ma fiche (Pro A)', 'proA', '/espace-pro/fiche')] },
  { code: 'FP3', intitule: 'Juger la fiabilité avant de choisir', statut: 'montree', detail: 'Badge vérifié, note et nombre d\'avis calculés, prestations confirmées, ancienneté ; mention claire « non vérifié ».',
    liens: [L('Fiche d\'un pro vérifié', 'client', '/professionnels/pro-a'), L('Fiche d\'un pro non vérifié', 'client', '/professionnels/pro-3')] },
  { code: 'FP4', intitule: 'S\'accorder sur une prestation et la suivre', statut: 'montree', detail: 'Demande, acceptation ou refus, annulation, réalisation, confirmation. Les transitions interdites sont refusées par la règle et testées.',
    liens: [L('Mes demandes (client)', 'client', '/mes-demandes'), L('Demandes reçues (Pro A)', 'proA', '/espace-pro/demandes'), L('Demande en attente', 'proA', '/espace-pro/demandes/dem-a9')] },
  { code: 'FP5', intitule: 'Se joindre par les canaux habituels', statut: 'simulee', detail: 'Appel et WhatsApp proposés une fois la demande acceptée. Rien ne part : le message apparaît dans la boîte d\'envoi de la barre de démo.',
    liens: [L('Demande acceptée côté client', 'client', '/mes-demandes')] },
  { code: 'FP6', intitule: 'Évaluer après une prestation', statut: 'montree', detail: 'Avis possible seulement après confirmation, un seul par prestation ; le professionnel peut répondre.',
    liens: [L('Mes demandes (client)', 'client', '/mes-demandes'), L('Mes avis (Pro A)', 'proA', '/espace-pro/avis')] },
  { code: 'FP7', intitule: 'Organiser prestations et rendez-vous', statut: 'montree', detail: 'Planning jour et semaine, rendez-vous hors plateforme, rappel la veille (simulé par WhatsApp).',
    liens: [L('Planning (Pro A)', 'proA', '/espace-pro/planning')] },
  { code: 'FP8', intitule: 'Établir devis et factures', statut: 'montree', detail: 'Devis numérotés, envoi, acceptation, facture sans ressaisie, aperçu imprimable. Le PDF passe par l\'impression du navigateur.',
    liens: [L('Devis et factures (Pro A)', 'proA', '/espace-pro/devis'), L('Nouveau devis', 'proA', '/espace-pro/devis/nouveau'), L('Mes documents (client)', 'client', '/mes-documents')] },
  { code: 'FP9', intitule: 'Suivre ses revenus', statut: 'montree', detail: 'Facturé et encaissé par mois, par devise, jamais additionnés.',
    liens: [L('Revenus (Pro A)', 'proA', '/espace-pro/revenus')] },
  { code: 'FP10', intitule: 'Gérer son fichier clients', statut: 'montree', detail: 'Clients de la marketplace et hors plateforme, recherche, ajout avec attestation d\'accord, suppression, export CSV.',
    liens: [L('Fichier clients (Pro A)', 'proA', '/espace-pro/clients'), L('Ajouter un client', 'proA', '/espace-pro/clients/nouveau')] },
  { code: 'FP11', intitule: 'Vérifier identité et qualifications', statut: 'montree', detail: 'Le professionnel dépose ses justificatifs (fichiers fictifs) ; l\'administrateur valide ou refuse avec motif, délai de 48 heures ouvrées affiché.',
    liens: [L('Dossiers à vérifier', 'admin', '/admin'), L('Ma vérification (Pro A)', 'proA', '/espace-pro/verification')] },
  { code: 'FP12', intitule: 'Traiter les signalements', statut: 'montree', detail: 'Signaler un profil ou un avis ; l\'administrateur retire, suspend ou classe, délai de 72 heures affiché.',
    liens: [L('Signalements', 'admin', '/admin/signalements'), L('Profil signalable', 'client', '/professionnels/pro-19')] },
  { code: 'FP13', intitule: 'Suivre dans le CRM une demande acceptée, sans ressaisie', statut: 'montree', detail: 'L\'acceptation publie un événement ; le CRM crée ou complète la fiche et ajoute le rendez-vous. Accepter deux fois ne crée rien de plus.',
    liens: [L('Accepter la demande en attente', 'proA', '/espace-pro/demandes/dem-a9')] },
];

const REGLES: Ligne[] = [
  { code: 'R1', intitule: 'Un numéro, un compte ; activation par code e-mail ou WhatsApp', statut: 'simulee', detail: 'Le code arrive dans la boîte d\'envoi simulée ; l\'envoi WhatsApp est simulé. Un numéro déjà utilisé est refusé.',
    liens: [L('Créer un compte', 'visiteur', '/compte/inscription'), L('Tentatives de doublon', 'admin', '/admin/doublons')] },
  { code: 'R2', intitule: 'Numéro du pro masqué avant acceptation', statut: 'montree', detail: 'Masqué sur la fiche et sur une demande envoyée, visible après acceptation.', liens: [L('Mes demandes', 'client', '/mes-demandes')] },
  { code: 'R3', intitule: 'Réalisée par le pro, puis confirmée par le client', statut: 'montree', detail: 'Après la date prévue, le client peut confirmer sans attendre (bouton « Date du rendez-vous » de la barre).', liens: [L('Mes demandes', 'client', '/mes-demandes')] },
  { code: 'R4', intitule: 'Sans confirmation, ni avis ni réputation', statut: 'montree', detail: 'La réputation est calculée uniquement sur les prestations confirmées.', liens: [L('Fiche de Patrick Mbuyi', 'client', '/professionnels/pro-a')] },
  { code: 'R5', intitule: 'Un avis par prestation confirmée ; réponse sans modification', statut: 'montree', detail: 'Le professionnel répond ; il ne peut ni modifier ni supprimer un avis.', liens: [L('Mes avis (Pro A)', 'proA', '/espace-pro/avis')] },
  { code: 'R6', intitule: 'Badge vérifié : WhatsApp confirmé et dossier validé', statut: 'montree', detail: 'Les deux conditions sont affichées sur la page de vérification.', liens: [L('Ma vérification (Pro A)', 'proA', '/espace-pro/verification')] },
  { code: 'R7', intitule: 'Une fiche client appartient à un seul professionnel', statut: 'montree', detail: 'Le Pro B qui ouvre une fiche, un devis ou une facture du Pro A voit « Accès refusé ». Un client commun a deux fiches indépendantes.',
    liens: [L('Pro B ouvre une fiche du Pro A', 'proB', '/espace-pro/clients/fiche-h1'), L('Pro B ouvre un devis du Pro A', 'proB', '/espace-pro/devis/devis-a01'), L('Pro B ouvre une facture du Pro A', 'proB', '/espace-pro/factures/fact-a01')] },
  { code: 'R8', intitule: 'Fiche complétée si le numéro est connu, sinon créée', statut: 'montree', detail: 'Le message affiché après acceptation dit ce qui a été fait.', liens: [L('Fichier clients (Pro A)', 'proA', '/espace-pro/clients')] },
  { code: 'R9', intitule: 'Client hors plateforme : nom, téléphone, commune, accord', statut: 'montree', detail: 'Formulaire limité à ces champs, attestation obligatoire, suppression sur demande.', liens: [L('Ajouter un client', 'proA', '/espace-pro/clients/nouveau')] },
  { code: 'R10', intitule: 'Devis accepté devient facture ; facture non modifiable', statut: 'montree', detail: 'Bouton « Créer la facture » sur un devis accepté ; aucune modification après émission.', liens: [L('Devis et factures', 'proA', '/espace-pro/devis')] },
  { code: 'R11', intitule: 'Numérotation automatique propre à chaque pro', statut: 'montree', detail: 'D-AAAA-0001 et F-AAAA-0001 par professionnel.', liens: [L('Devis du Pro A', 'proA', '/espace-pro/devis'), L('Devis du Pro B', 'proB', '/espace-pro/devis')] },
  { code: 'R12', intitule: 'Chaque montant porte sa devise ; CDF et USD jamais additionnés', statut: 'montree', detail: 'Totaux séparés partout.', liens: [L('Revenus (Pro A)', 'proA', '/espace-pro/revenus')] },
  { code: 'R13', intitule: 'Le client paie directement ; le pro déclare l\'encaissement', statut: 'montree', detail: 'Aucun paiement dans l\'application.', liens: [L('Factures (Pro A)', 'proA', '/espace-pro/devis?onglet=factures')] },
  { code: 'R14', intitule: 'Immatriculation facultative', statut: 'montree', detail: 'Champ facultatif repris sur les documents s\'il est renseigné.', liens: [L('Devis et factures', 'proA', '/espace-pro/devis')] },
];

const ATTENDUS: Ligne[] = [
  { code: 'FA1', intitule: 'Utilisable par des personnes peu habituées au numérique', statut: 'montree', detail: 'Mots simples, une action par écran, boutons de 44 px. Les tests avec 5 personnes restent à faire.', liens: [L('Accueil', 'visiteur', '/')] },
  { code: 'FA2', intitule: 'Fonctionne sur un smartphone d\'entrée de gamme', statut: 'simulee', detail: 'Mise en page pensée pour 360 px, pages légères. Non mesuré sur un vrai appareil.', liens: [] },
  { code: 'FA3', intitule: 'Consomme peu de données', statut: 'montree', detail: 'Accueil sous 1 Mo au premier chargement, polices et images locales, pages chargées à la demande.', liens: [L('Accueil', 'visiteur', '/')] },
  { code: 'FA4', intitule: 'Utilisable avec une connexion lente ou coupée, sans perte de saisie', statut: 'simulee', detail: 'Bouton « Réseau » de la barre : les saisies sont gardées, les actions attendent puis partent une seule fois.', liens: [L('Nouveau devis', 'proA', '/espace-pro/devis/nouveau')] },
  { code: 'FA5', intitule: 'Service essentiel malgré un tiers indisponible', statut: 'simulee', detail: 'La recherche par commune ne dépend d\'aucun service tiers ; e-mail et WhatsApp sont simulés.', liens: [L('Recherche', 'visiteur', '/recherche')] },
  { code: 'FA6', intitule: 'Localiser malgré des adresses imprécises', statut: 'non_applicable', detail: 'Commune, quartier et repère sont montrés. La carte et le GPS prévus par l\'AFB sont exclus de la maquette (aucune tuile, aucun service externe).', liens: [L('Recherche', 'visiteur', '/recherche')] },
  { code: 'FA7', intitule: 'Chaque compte rattaché à une personne joignable', statut: 'simulee', detail: 'Activation obligatoire par code ; numéro confirmé par WhatsApp simulé.', liens: [L('Créer un compte', 'visiteur', '/compte/inscription')] },
  { code: 'FA8', intitule: 'Protéger les données personnelles', statut: 'non_applicable', detail: 'Pas de mot de passe ni de serveur dans la maquette ; seul le masquage du numéro est montré.', liens: [] },
  { code: 'FA9', intitule: 'Respecter le Code du numérique', statut: 'montree', detail: 'Consentement daté et retirable, copie des données (JSON), suppression du compte.', liens: [L('Mes données (client)', 'client', '/compte/mes-donnees')] },
  { code: 'FA10', intitule: 'Résister aux attaques techniques', statut: 'non_applicable', detail: 'Sans serveur, rien à attaquer ; à traiter dans le produit réel.', liens: [] },
  { code: 'FA11', intitule: 'Détecter et limiter les fraudes', statut: 'montree', detail: 'Tentatives de doublon de numéro, photos identiques entre profils, signalements.', liens: [L('Doublons', 'admin', '/admin/doublons'), L('Signalements', 'admin', '/admin/signalements')] },
  { code: 'FA12', intitule: 'Avis fiables et non manipulables', statut: 'montree', detail: 'Un avis par prestation confirmée ; règles testées.', liens: [L('Fiche de Patrick Mbuyi', 'client', '/professionnels/pro-a')] },
  { code: 'FA13', intitule: 'Devis et factures valables pour un indépendant informel', statut: 'montree', detail: 'Mentions de l\'émetteur et du client, numéro, date, devise, immatriculation facultative.', liens: [L('Aperçu d\'une facture', 'proA', '/espace-pro/documents/facture/fact-a01/apercu')] },
  { code: 'FA14', intitule: 'Mise en ligne reproductible', statut: 'simulee', detail: 'Déploiement GitHub Pages par GitHub Actions à chaque push sur main (tests puis build).', liens: [] },
  { code: 'FA15', intitule: 'Surveillée, sauvegardée, restaurée', statut: 'non_applicable', detail: 'Hors périmètre d\'une maquette statique ; l\'état est seulement gardé dans le navigateur.', liens: [] },
  { code: 'FA16', intitule: 'Comprise, corrigée et enrichie par l\'équipe', statut: 'simulee', detail: 'Domaines séparés, bus d\'événements typé, règles pures testées, vérification des frontières en CI.', liens: [] },
  { code: 'FA17', intitule: 'Export et suppression à la fin du service', statut: 'montree', detail: 'Export lisible des données d\'un compte et suppression.', liens: [L('Mes données (Pro A)', 'proA', '/espace-pro/mes-donnees')] },
];

/** Page Couverture : chaque fonction des documents, son statut honnête et le chemin pour la voir. */
@Component({
  selector: 'app-couverture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="conteneur pile">
      <h1>Couverture fonctionnelle</h1>
      <p>Chaque fonction de l'analyse fonctionnelle et chaque règle du cahier des charges, avec son statut dans la maquette.
        Un lien change de rôle si besoin, puis ouvre l'écran.</p>
      <ul class="legende liste-nue">
        <li><span class="pastille ton-vert">Montrée</span> utilisable dans la maquette</li>
        <li><span class="pastille ton-ocre">Simulée</span> montrée, mais sans le service réel (e-mail, WhatsApp, réseau)</li>
        <li><span class="pastille ton-gris">Non applicable</span> hors d'une maquette statique, ou exclue par la consigne</li>
      </ul>
      <p class="resume">{{ resume() }}</p>

      <div class="onglets" role="tablist" aria-label="Sections">
        @for (s of sections; track s.code) {
          <button type="button" role="tab" [attr.aria-selected]="section() === s.code" (click)="section.set(s.code)">{{ s.libelle }}</button>
        }
      </div>

      <ul class="liste-nue pile" role="tabpanel">
        @for (l of lignes(); track l.code) {
          <li class="carte ligne" [attr.id]="l.code">
            <div class="tete">
              <span class="code">{{ l.code }}</span>
              <h2>{{ l.intitule }}</h2>
              <span class="pastille" [class]="ton(l.statut)">{{ libelle(l.statut) }}</span>
            </div>
            <p>{{ l.detail }}</p>
            @if (l.liens.length) {
              <div class="rangee">
                @for (k of l.liens; track k.route + k.role) {
                  <button type="button" class="btn btn-neutre" (click)="ouvrir(k)">{{ k.libelle }}</button>
                }
              </div>
            }
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    .legende { display: grid; gap: 6px; }
    .resume { font-weight: 700; }
    .ligne .tete { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; }
    .ligne h2 { font-size: 1rem; margin: 0; flex: 1 1 200px; }
    .code { font-weight: 700; color: var(--vert); min-width: 3.2em; }
    .ligne p { margin: 6px 0; }
  `,
})
export class CouverturePage {
  private readonly demo = inject(Demo);
  private readonly router = inject(Router);

  protected readonly sections = [
    { code: 'fp', libelle: 'Fonctions (FP)', lignes: FONCTIONS },
    { code: 'r', libelle: 'Règles (R)', lignes: REGLES },
    { code: 'fa', libelle: 'Attendus (FA)', lignes: ATTENDUS },
  ] as const;
  protected readonly section = signal<'fp' | 'r' | 'fa'>('fp');
  protected readonly lignes = computed(() => this.sections.find((s) => s.code === this.section())!.lignes);
  protected readonly resume = computed(() => {
    const toutes = [...FONCTIONS, ...REGLES, ...ATTENDUS];
    const n = (s: Statut) => toutes.filter((l) => l.statut === s).length;
    return `${toutes.length} éléments : ${n('montree')} montrés, ${n('simulee')} simulés, ${n('non_applicable')} non applicables.`;
  });

  protected libelle(s: Statut): string {
    return LIBELLE_STATUT[s];
  }

  protected ton(s: Statut): string {
    return 'pastille ' + (s === 'montree' ? 'ton-vert' : s === 'simulee' ? 'ton-ocre' : 'ton-gris');
  }

  protected ouvrir(k: Lien): void {
    if (this.demo.roleCourant() !== k.role) this.demo.changerRole(k.role, false);
    void this.router.navigateByUrl(k.route);
  }
}
