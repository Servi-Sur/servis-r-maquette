import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { StatutDevisComponent } from '../../crm/ui/statuts.component';
import { Avatar } from '../../socle/ui/avatar.component';
import { BadgeVerification, Etoiles, ReputationComponent } from '../../marketplace/ui/reperes.component';
import { Compteur } from '../../socle/ui/compteur.component';
import { Icone } from '../../socle/ui/icone.component';
import { MontantPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { BarreBas } from '../../shell/barre-bas.component';
import { LiensMenu } from '../../shell/liens-menu.component';
import { BarreDuBas, GroupeLiens } from '../../shell/menus.service';

/**
 * Tous les composants partagés, dans leurs états et dans l'ordre de la planche « A. Proche ».
 * Les exemples utilisent les vraies classes et les vrais composants : ce qui change dans l'application change ici.
 */
@Component({
  selector: 'app-composants',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Avatar, BadgeVerification, BarreBas, Compteur, Etoiles, Icone, LiensMenu, MontantPipe, ReputationComponent, StatutDevisComponent],
  template: `
    <div class="conteneur page">
      <header>
        <h1>Composants</h1>
        <p class="discret">Orientation « A. Proche » : fond blanc, formes douces, boutons verts. Les états survol, appui et clavier sont figés pour être comparés.</p>
      </header>

      <div class="deux">
        <section aria-labelledby="c-textes">
          <h2 id="c-textes">Textes</h2>
          <p class="ex-titre">Titre de page, 24</p>
          <p class="ex-section">Titre de section, 17</p>
          <p>Texte de lecture en 15, pour les descriptions et les messages.</p>
          <p class="petit">Texte d'interface en 14, pour les listes, tableaux et boutons.</p>
          <p class="aide">Légende en 13. Police : Figtree. Sous 720 px, les titres passent à 20 et 16.</p>
        </section>
        <section aria-labelledby="c-couleurs">
          <h2 id="c-couleurs">Couleurs</h2>
          <ul class="liste-nue couleurs">
            @for (c of couleurs; track c.nom) {
              <li><span class="echantillon" [style.background]="c.valeur"></span><span class="aide"><strong>{{ c.nom }}</strong> {{ c.code }}</span></li>
            }
          </ul>
        </section>
      </div>

      <section aria-labelledby="c-boutons">
        <h2 id="c-boutons">Boutons et leurs états</h2>
        <div class="boutons">
          @for (b of boutons; track b.nom) {
            <h3>{{ b.nom }}</h3>
            <ul class="liste-nue etats">
              <li><span class="aide">Repos</span><button type="button" [class]="b.classe">{{ b.texte }}</button></li>
              <li><span class="aide">Survol</span><button type="button" [class]="b.classe + ' est-survole'">{{ b.texte }}</button></li>
              <li><span class="aide">Appui</span><button type="button" [class]="b.classe + ' est-appuye'">{{ b.texte }}</button></li>
              <li><span class="aide">Clavier</span><button type="button" [class]="b.classe + ' est-focus'">{{ b.texte }}</button></li>
              <li><span class="aide">Désactivé</span><button type="button" [class]="b.classe" disabled>{{ b.texte }}</button></li>
              <li><span class="aide">En cours</span><button type="button" [class]="b.classe" aria-busy="true">{{ b.enCours }}</button></li>
            </ul>
          }
        </div>
        <div class="rangee essai">
          <button type="button" class="btn btn-primaire" [attr.aria-busy]="occupe()" (click)="envoyer()" data-test="essai-envoi">{{ occupe() ? 'Envoi…' : 'Essayer un envoi' }}</button>
          <span class="petit" aria-live="polite" data-test="nombre-envois">Envois comptés : {{ envois() }}. Un second appui pendant l'envoi est refusé.</span>
        </div>
        <div class="sombre sur-fond-sombre">
          <span class="petit">Sur un fond vert ou sombre, le contour du clavier est blanc</span>
          <button type="button" class="btn btn-primaire est-focus">Envoyer</button>
        </div>
      </section>

      <section aria-labelledby="c-champs">
        <h2 id="c-champs">Champs de saisie</h2>
        <div class="grille champs">
          <div class="champ"><label for="x1">Nom complet</label><input id="x1" type="text" placeholder="Ex. Mireille Kabongo" /></div>
          <div class="champ"><label for="x2">Quartier</label><input id="x2" type="text" class="est-focus" value="Salongo" /></div>
          <div class="champ"><label for="x3">Téléphone</label><input id="x3" type="tel" value="+243 000 0" aria-invalid="true" aria-describedby="x3-err" /><span id="x3-err" class="erreur">Il manque 5 chiffres</span></div>
          <div class="champ"><label for="x4">Commune du compte</label><input id="x4" type="text" value="Lemba" disabled aria-describedby="x4-aide" /><span id="x4-aide" class="aide">Modifiable dans Mes données</span></div>
        </div>
      </section>

      <div class="trois">
        <section aria-labelledby="c-liste">
          <h2 id="c-liste">Liste déroulante</h2>
          <div class="champ">
            <label for="x5">Métier</label>
            <select id="x5"><option>Couturière</option><option selected>Électricien</option><option>Mécanicien</option><option>Plombier</option></select>
          </div>
        </section>
        <section aria-labelledby="c-choix">
          <h2 id="c-choix">Choix</h2>
          <label class="case"><input type="checkbox" checked /> Profils vérifiés</label>
          <label class="case"><input type="checkbox" /> Disponible le samedi</label>
          <label class="case"><input type="radio" name="devise" checked /> Franc congolais</label>
          <label class="case"><input type="radio" name="devise" /> Dollar</label>
          <div class="rangee bascule" role="group" aria-label="Affichage">
            <button type="button" class="btn" [attr.aria-pressed]="!plan()" (click)="plan.set(false)"><app-icone nom="liste" />Liste</button>
            <button type="button" class="btn" [attr.aria-pressed]="plan()" (click)="plan.set(true)"><app-icone nom="carte" />Plan</button>
          </div>
        </section>
        <section aria-labelledby="c-liens">
          <h2 id="c-liens">Liens et icônes</h2>
          <ul class="liste-nue liens">
            <li><a routerLink="/professionnels/pro-a" class="repos">Voir la fiche</a><span class="aide">Repos</span></li>
            <li><a routerLink="/professionnels/pro-a" class="survol">Voir la fiche</a><span class="aide">Survol</span></li>
            <li><a routerLink="/professionnels/pro-a" class="visite">Voir la fiche</a><span class="aide">Visité</span></li>
            <li><a routerLink="/professionnels/pro-a" class="repos est-focus">Voir la fiche</a><span class="aide">Clavier</span></li>
          </ul>
          <p class="icones">@for (i of icones; track i) { <app-icone [nom]="i" /> }</p>
          <p class="rangee"><app-avatar nom="Patrick Mbuyi" /><app-avatar nom="Grâce Nsimba" /><app-compteur [n]="2" /><app-compteur [n]="120" /></p>
        </section>
      </div>

      <section aria-labelledby="c-menus">
        <h2 id="c-menus">Menus</h2>
        <div class="menus">
          <div><h3>Menu latéral</h3><div class="carte lateral"><app-liens-menu [groupes]="lateral" /></div></div>
          <div class="pile">
            <div><h3>Barre du haut</h3><p class="petit">C'est celle de cette page, à partir de 900 px. Choisissez « Client » pour le menu « Compte », « Visiteur » pour « Créer un compte ».</p></div>
            <div><h3>Barre du bas</h3><app-barre-bas [exemple]="bas" /><p class="aide sous">Client sous 900 px, professionnel sous 1024 px. « Plus » ouvre les autres liens.</p></div>
            <div><h3>Onglets</h3>
        <div class="onglets" role="tablist" aria-label="Exemple d'onglets">
          @for (o of ['Devis (13)', 'Factures (8)']; track o; let i = $index) { <button type="button" role="tab" [attr.aria-selected]="onglet() === i" (click)="onglet.set(i)">{{ o }}</button> }
        </div></div></div></div>
      </section>

      <section aria-labelledby="c-cartes">
        <h2 id="c-cartes">Résultat de recherche</h2>
        <div class="grille grille-2">
          <a class="carte carte-lien pro" routerLink="/professionnels/pro-a">
            <span class="rangee-espacee"><span class="gras">Patrick Mbuyi</span><app-badge-verification [verifie]="true" /></span>
            <span class="petit discret">Électricien, Limete</span>
            <app-reputation [r]="{ note: 4.7, nbAvis: 6, nbConfirmees: 7 }" />
            <span class="petit">Carte cliquable : une ombre, sans contour.</span>
          </a>
          <div class="carte pro">
            <span class="rangee-espacee"><span class="gras">Christian Ilunga</span><app-badge-verification [verifie]="false" /></span>
            <span class="petit discret">Électricien, Matete</span>
            <app-etoiles [note]="3" />
            <span class="petit">Carte simple : un contour, sans ombre.</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="c-tableau">
        <h2 id="c-tableau">Tableau et statuts</h2>
        <div class="tableau-conteneur">
          <table class="tableau" role="table">
            <caption class="visuellement-cache">Exemple de devis</caption>
            <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Numéro</th><th role="columnheader" scope="col">Client</th><th role="columnheader" scope="col">Date</th><th role="columnheader" scope="col" class="droite">Montant</th><th role="columnheader" scope="col">Statut</th></tr></thead>
            <tbody role="rowgroup">
              @for (d of devis; track d.numero) {
                <tr role="row">
                  <td role="cell" data-nom="Numéro"><a routerLink="/composants">{{ d.numero }}</a></td>
                  <td role="cell" data-nom="Client">{{ d.client }}</td>
                  <td role="cell" data-nom="Date">{{ d.date }}</td>
                  <td role="cell" data-nom="Montant" class="droite nombre">{{ d.total | montant: d.devise }}</td>
                  <td role="cell" data-nom="Statut"><app-statut-devis [devis]="{ statut: d.statut }" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <div class="deux">
        <section class="pile-petite" aria-labelledby="c-messages">
          <h2 id="c-messages">Messages</h2>
          <div class="encart petit"><strong>Demande envoyée</strong><br />Patrick Mbuyi vous répondra dans la messagerie.</div>
          <div class="encart encart-ocre encart-reseau petit"><strong>Hors connexion</strong><br />Votre demande est gardée. Elle partira au retour du réseau.</div>
          <div class="encart encart-rouge petit"><strong>La photo n'est pas partie</strong><br />Elle dépasse 5 Mo. Choisissez-en une plus légère.</div>
          <div class="encart encart-bleu petit"><strong>À savoir</strong><br />Vous pouvez répondre une fois à chaque avis.</div>
          <div class="rangee">
            <button type="button" class="btn" (click)="retours.afficher('Fiche enregistrée.')">Montrer une confirmation</button>
            <button type="button" class="btn btn-danger" (click)="supprimer()">Ouvrir la fenêtre</button>
          </div>
        </section>
        <section class="pile-petite" aria-labelledby="c-vide">
          <h2 id="c-vide">Chargement et liste vide</h2>
          <div class="carte chargement" role="img" aria-label="Chargement"><span class="attente-forme image"></span><span class="lignes"><span class="attente-forme" style="width:55%"></span><span class="attente-forme" style="width:80%"></span></span></div>
          <div class="vide"><p><strong>Aucun devis ce mois-ci</strong><br />Un devis se crée en moins de 3 minutes.</p><button type="button" class="btn btn-primaire">Créer un devis</button></div>
        </section>
      </div>
    </div>
  `,
  styles: `
    .page { display: grid; gap: 40px; }
    .page > *, .deux > *, .trois > * { min-width: 0; }
    .page h2 { margin-bottom: 12px; }
    .deux, .trois { display: grid; gap: 40px; align-items: start; }
    @media (min-width: 900px) { .deux { grid-template-columns: 1fr 1fr; } .trois { grid-template-columns: repeat(3, 1fr); } .champs { grid-template-columns: repeat(4, 1fr); } }
    .ex-titre { margin: 0 0 4px; font-size: 1.5rem; line-height: 1.2; font-weight: 600; letter-spacing: -.01em; }
    .ex-section { margin: 0 0 4px; font-size: 1.0625rem; font-weight: 600; }
    @media (max-width: 719px) { .ex-titre { font-size: 1.25rem; } .ex-section { font-size: 1rem; } }
    .couleurs { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 12px; }
    .echantillon { display: block; height: 48px; margin-bottom: 4px; border: 1px solid var(--bordure); border-radius: var(--rayon); }
    .boutons { display: grid; gap: 14px 16px; }
    .boutons h3 { margin: 0; font-size: .875rem; }
    .etats { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px 8px; }
    .etats li { display: grid; gap: 4px; justify-items: start; }
    @media (min-width: 900px) { .boutons { grid-template-columns: 100px minmax(0, 1fr); align-items: center; } .etats { grid-template-columns: repeat(6, 1fr); } .etats ~ .etats .aide { display: none; } }
    .bascule { margin-top: 8px; }
    .essai { margin-top: 20px; }
    .sombre { display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: center; margin-top: 16px; padding: 16px; border-radius: var(--rayon-bloc); background: var(--vert); color: #fff; }
    .menus { display: grid; gap: 24px 40px; }
    .lateral { max-width: 240px; padding: 10px; }
    .sous { margin: 6px 0 0; }
    @media (min-width: 720px) { .menus { grid-template-columns: 240px minmax(0, 1fr); } }
    .liens { display: flex; flex-wrap: wrap; gap: 12px 16px; }
    .liens li { display: grid; justify-items: start; }
    .repos { color: var(--vert); border-radius: 3px; }
    .survol { color: var(--vert-appui); text-decoration-thickness: 2px; }
    .visite { color: #5b3f7a; }
    .icones { display: flex; flex-wrap: wrap; gap: 16px; margin: 16px 0; }
    .pro { display: grid; gap: 4px; align-content: start; }
    .chargement { display: flex; gap: 12px; align-items: center; }
    .chargement .image { width: 44px; height: 44px; border-radius: var(--rayon); }
    .lignes { flex: 1; display: grid; gap: 8px; }
  `,
})
export class ComposantsPage {
  protected readonly retours = inject(Retours);
  protected readonly plan = signal(false);
  protected readonly onglet = signal(0);
  protected readonly occupe = signal(false);
  protected readonly envois = signal(0);

  protected readonly couleurs = [
    { nom: 'Fond', valeur: '#ffffff', code: '#ffffff' },
    { nom: 'Fond discret', valeur: 'var(--gris-clair)', code: '#f4f6f5' },
    { nom: 'Action', valeur: 'var(--vert)', code: '#1d5b47' },
    { nom: 'Sélection', valeur: 'var(--vert-clair)', code: '#e9f1ec' },
    { nom: 'Notes', valeur: 'var(--ocre)', code: '#de8f2b' },
    { nom: 'Compteurs', valeur: 'var(--compteur)', code: '#f2a93b' },
    { nom: 'Danger', valeur: 'var(--rouge)', code: '#b42318' },
    { nom: 'Texte', valeur: 'var(--texte)', code: '#16211c' },
  ];
  protected readonly boutons = [
    { nom: 'Principal', classe: 'btn btn-primaire', texte: 'Envoyer', enCours: 'Envoi…' },
    { nom: 'Secondaire', classe: 'btn', texte: 'Modifier', enCours: 'Ouverture…' },
    { nom: 'Discret', classe: 'btn btn-lien', texte: 'Annuler', enCours: 'Annulation…' },
    { nom: 'Danger', classe: 'btn btn-danger btn-plein', texte: 'Supprimer', enCours: 'Suppression…' },
    { nom: 'Danger discret', classe: 'btn btn-danger', texte: 'Refuser', enCours: 'Refus…' },
  ];
  // Le premier lien est marqué actif sur cette page, pour montrer l'état choisi.
  protected readonly lateral: GroupeLiens[] = [
    {
      liens: [
        { lien: '/espace-pro', libelle: 'Tableau de bord', icone: 'maison', exact: true, aussi: ['/composants'] },
        { lien: '/espace-pro/demandes', libelle: 'Demandes reçues', icone: 'enveloppe', compteur: 2 },
        { lien: '/espace-pro/planning', libelle: 'Planning', icone: 'calendrier' },
      ],
    },
    {
      titre: 'Gestion',
      liens: [
        { lien: '/espace-pro/clients', libelle: 'Fichier clients', icone: 'utilisateurs' },
        { lien: '/espace-pro/devis', libelle: 'Devis et factures', icone: 'document' },
        { lien: '/espace-pro/revenus', libelle: 'Revenus', icone: 'argent' },
      ],
    },
  ];
  protected readonly bas: BarreDuBas = {
    liens: [
      { lien: '/', libelle: 'Rechercher', icone: 'recherche', exact: true, aussi: ['/composants'] },
      { lien: '/messages', libelle: 'Messages', icone: 'message', compteur: 120, suffixe: 'non lus' },
      { lien: '/mes-demandes', libelle: 'Demandes', icone: 'liste' },
    ],
    plus: [{ liens: [{ lien: '/mes-documents', libelle: 'Devis et factures', icone: 'document' }, { lien: '/notifications', libelle: 'Notifications', icone: 'cloche' }] }],
  };
  protected readonly icones = ['recherche', 'message', 'calendrier', 'document', 'telephone', 'photo', 'cloche', 'utilisateur', 'carte'];
  protected readonly devis = [
    { numero: 'D-2027-0008', client: 'Olivier Kasongo', date: '20 mars', total: 154, devise: 'USD', statut: 'modification_demandee' },
    { numero: 'D-2027-0010', client: 'Béatrice Nlandu', date: '19 mars', total: 70000, devise: 'CDF', statut: 'accepte' },
    { numero: 'D-2027-0007', client: 'Clarisse Mbombo', date: '18 mars', total: 150000, devise: 'CDF', statut: 'envoye' },
    { numero: 'D-2027-0009', client: 'Joseph Kiala', date: '11 mars', total: 146000, devise: 'CDF', statut: 'refuse' },
    { numero: 'D-2027-0011', client: 'Ruth Mbala', date: '21 mars', total: 198, devise: 'USD', statut: 'brouillon' },
  ] as const;

  protected envoyer(): void {
    if (this.occupe()) return;
    this.occupe.set(true);
    this.envois.update((n) => n + 1);
    setTimeout(() => this.occupe.set(false), 1500);
  }

  protected supprimer(): void {
    void this.retours.confirmer({ titre: 'Supprimer la fiche de Joseph Kiala ?', message: 'Exemple : rien ne sera supprimé.', confirmer: 'Supprimer la fiche', danger: true });
  }
}
