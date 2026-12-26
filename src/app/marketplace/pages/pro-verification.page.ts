import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { formatDuree } from '../../socle/temps';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { Justificatif } from '../modeles';
import { delaiDossier } from '../regles/moderation';
import { Profils } from '../services/profils.service';
import { BadgeVerification } from '../ui/reperes.component';

const NATURES: { code: Justificatif['nature']; libelle: string; exemple: string }[] = [
  { code: 'identite', libelle: "Pièce d'identité (carte d'électeur)", exemple: 'carte-electeur.pdf' },
  { code: 'qualification', libelle: 'Diplôme ou attestation', exemple: 'attestation-formation.pdf' },
  { code: 'realisation', libelle: 'Photo de réalisation', exemple: 'photo-chantier.jpg' },
  { code: 'reference', libelle: 'Référence d\'un ancien client', exemple: 'lettre-reference.pdf' },
];

const STATUTS = {
  non_soumis: { texte: 'Pas encore envoyé', ton: 'ton-gris', icone: 'document' },
  en_attente: { texte: 'En cours de vérification', ton: 'ton-bleu', icone: 'sablier' },
  valide: { texte: 'Validé', ton: 'ton-vert', icone: 'verifie' },
  refuse: { texte: 'Refusé', ton: 'ton-rouge', icone: 'croix' },
} as const;

/** Dépôt des justificatifs et suivi du dossier (FP11), conditions du badge (R6). */
@Component({
  selector: 'app-pro-verification',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icone, DateFrPipe, BadgeVerification],
  template: `
    @if (vue(); as v) {
      <div class="pile">
        <div class="titre-page"><h1>Vérification</h1><app-badge-verification [verifie]="v.verifie" /></div>

        <section class="carte pile-petite" aria-labelledby="t-cond">
          <h2 id="t-cond">Pour obtenir le badge « vérifié »</h2>
          <ul class="liste-nue pile-petite">
            <li class="condition">
              <span class="pastille" [class.ton-vert]="v.compte.telephoneConfirme" [class.ton-ocre]="!v.compte.telephoneConfirme">
                <app-icone [nom]="v.compte.telephoneConfirme ? 'check' : 'attention'" [taille]="14" />{{ v.compte.telephoneConfirme ? 'Fait' : 'À faire' }}</span>
              <span>Numéro confirmé par WhatsApp</span>
              @if (!v.compte.telephoneConfirme) {
                <a class="btn btn-primaire" [routerLink]="['/compte/activation', v.compte.id]" data-test="confirmer-whatsapp">Confirmer mon numéro</a>
              }
            </li>
            <li class="condition">
              <span class="pastille" [class.ton-vert]="v.profil.dossier.statut === 'valide'" [class.ton-ocre]="v.profil.dossier.statut !== 'valide'">
                <app-icone [nom]="v.profil.dossier.statut === 'valide' ? 'check' : 'attention'" [taille]="14" />{{ v.profil.dossier.statut === 'valide' ? 'Fait' : 'À faire' }}</span>
              <span>Dossier validé par l'équipe Servisûr</span>
            </li>
          </ul>
        </section>

        <section class="carte pile-petite" aria-labelledby="t-dossier">
          <div class="rangee-espacee">
            <h2 id="t-dossier" style="margin:0">Mon dossier</h2>
            <span class="pastille" [class]="'pastille ' + statuts[v.profil.dossier.statut].ton"><app-icone [nom]="statuts[v.profil.dossier.statut].icone" [taille]="14" />{{ statuts[v.profil.dossier.statut].texte }}</span>
          </div>
          @if (v.profil.dossier.statut === 'en_attente' && delai(); as d) {
            <p class="petit">Envoyé le {{ v.profil.dossier.soumisLe | dateFr: 'dateHeure' }}. Réponse au plus tard le {{ d.echeance | dateFr: 'dateHeure' }} (48 h ouvrées).</p>
          }
          @if (motifRefus(); as m) {
            <div class="encart encart-rouge"><p class="gras" style="margin:0">Motif du refus</p><p style="margin:0">{{ m }}</p></div>
          }

          <h3>Justificatifs déposés</h3>
          @if (v.profil.dossier.justificatifs.length === 0) {
            <p class="vide">Aucun justificatif.</p>
          } @else {
            <ul class="liste-nue liste-lignes">
              @for (j of v.profil.dossier.justificatifs; track j.id) {
                <li class="rangee-espacee">
                  <span><app-icone nom="piece" [taille]="16" /> <span class="gras">{{ j.nom }}</span> <span class="petit discret">· {{ libelleNature(j.nature) }} · {{ j.deposeLe | dateFr: 'court' }}</span></span>
                  @if (modifiable()) {
                    <button type="button" class="btn btn-lien petit" (click)="profils.retirerJustificatif(v.compte.id, j.id)">Retirer</button>
                  }
                </li>
              }
            </ul>
          }

          @if (modifiable()) {
            <form class="pile-petite carte" (ngSubmit)="deposer()">
              <h3 style="margin:0">Ajouter un justificatif</h3>
              <div class="champ">
                <label for="nature">Type</label>
                <select id="nature" name="nature" [(ngModel)]="nature">
                  @for (n of natures; track n.code) { <option [value]="n.code">{{ n.libelle }}</option> }
                </select>
              </div>
              <div class="champ">
                <label for="fichier">Fichier</label>
                <input id="fichier" type="file" (change)="choisirFichier($event)" />
                <span class="aide">Maquette : seul le nom du fichier est gardé, rien n'est envoyé. Vous pouvez aussi utiliser un fichier d'exemple.</span>
              </div>
              <div class="rangee">
                <button type="submit" class="btn">Déposer {{ nomFichier() || 'le fichier' }}</button>
                <button type="button" class="btn btn-neutre" (click)="exemple()">Utiliser un fichier d'exemple</button>
              </div>
            </form>
            <button type="button" class="btn btn-primaire" (click)="soumettre()" data-test="soumettre-dossier">Envoyer mon dossier pour vérification</button>
          }
        </section>

        @if (v.profil.dossier.historique.length) {
          <section class="carte" aria-labelledby="t-hist">
            <h2 id="t-hist">Historique</h2>
            <ol class="liste-nue pile-petite petit">
              @for (h of v.profil.dossier.historique; track $index) {
                <li>{{ h.date | dateFr: 'dateHeure' }} : {{ h.decision === 'soumis' ? 'dossier envoyé' : h.decision === 'valide' ? 'dossier validé' : 'dossier refusé (' + h.motif + ')' }}</li>
              }
            </ol>
          </section>
        }
      </div>
    }
  `,
  styles: `.condition { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }`,
})
export class ProVerificationPage {
  protected readonly profils = inject(Profils);
  private readonly comptes = inject(Comptes);
  private readonly horloge = inject(Horloge);
  private readonly retours = inject(Retours);
  protected readonly natures = NATURES;
  protected readonly statuts = STATUTS;
  protected nature: Justificatif['nature'] = 'identite';
  protected readonly nomFichier = signal('');

  protected readonly vue = computed(() => this.profils.vue(this.comptes.courant()?.id ?? ''));
  protected readonly modifiable = computed(() => ['non_soumis', 'refuse'].includes(this.vue()?.profil.dossier.statut ?? ''));
  protected readonly delai = computed(() => {
    const s = this.vue()?.profil.dossier.soumisLe;
    return s ? delaiDossier(s, this.horloge.maintenant()) : null;
  });
  protected readonly motifRefus = computed(() => {
    const v = this.vue();
    if (v?.profil.dossier.statut !== 'refuse') return null;
    return [...v.profil.dossier.historique].reverse().find((h) => h.decision === 'refuse')?.motif ?? null;
  });
  protected readonly formatDuree = formatDuree;

  protected libelleNature(n: Justificatif['nature']): string {
    return NATURES.find((x) => x.code === n)?.libelle ?? n;
  }

  protected choisirFichier(e: Event): void {
    const f = (e.target as HTMLInputElement).files?.[0];
    this.nomFichier.set(f?.name ?? '');
  }

  protected exemple(): void {
    this.nomFichier.set(NATURES.find((n) => n.code === this.nature)!.exemple);
    this.deposer();
  }

  protected deposer(): void {
    const id = this.comptes.courant()?.id;
    if (!id) return;
    if (!this.nomFichier()) {
      this.retours.afficher('Choisissez un fichier ou utilisez un fichier d\'exemple.', 'erreur');
      return;
    }
    this.profils.ajouterJustificatif(id, this.nomFichier(), this.nature);
    this.retours.afficher(`${this.nomFichier()} ajouté au dossier.`);
    this.nomFichier.set('');
  }

  protected async soumettre(): Promise<void> {
    const id = this.comptes.courant()?.id;
    if (!id) return;
    const ok = await this.retours.confirmer({
      titre: 'Envoyer votre dossier ?',
      message: "Vous ne pourrez plus le modifier pendant la vérification. L'équipe répond sous 48 h ouvrées.",
      confirmer: 'Envoyer',
    });
    if (!ok) return;
    const err = this.profils.soumettreDossier(id);
    this.retours.afficher(err ?? 'Dossier envoyé. Réponse sous 48 h ouvrées.', err ? 'erreur' : 'succes');
  }
}
