import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { formatDuree } from '../../socle/temps';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe, TelephonePipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { libelleMetier } from '../modeles';
import { delaiDossier, motifValide } from '../regles/moderation';
import { Moderation } from '../services/moderation.service';
import { Profils } from '../services/profils.service';

/** FP11 : dossiers à vérifier, délai restant sur 48 h ouvrées, refus motivé, historique. */
@Component({
  selector: 'app-admin-dossiers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icone, DateFrPipe, TelephonePipe],
  template: `
    <div class="pile">
      <h1>Dossiers à vérifier</h1>
      <div class="dispo" [class.avec-detail]="!!selection()">
        <section aria-labelledby="t-liste">
          <h2 id="t-liste" class="visuellement-cache">Liste des dossiers en attente</h2>
          @if (enAttente().length === 0) {
            <p class="vide">Aucun dossier en attente.</p>
          } @else {
            <ul class="liste-nue pile-petite">
              @for (d of enAttente(); track d.vue.compte.id) {
                <li>
                  <a class="carte carte-lien ligne" [routerLink]="['/admin/dossiers', d.vue.compte.id]" [class.choisi]="selection()?.compte?.id === d.vue.compte.id">
                    <span class="pile-petite">
                      <span class="gras">{{ d.vue.compte.nom }}</span>
                      <span class="petit">{{ metiers(d.vue.profil.metiers) }} · {{ d.vue.compte.commune }}</span>
                    </span>
                    <span class="pastille" [class.ton-rouge]="d.restant < 8" [class.ton-ocre]="d.restant >= 8 && d.restant < 24" [class.ton-gris]="d.restant >= 24">
                      <app-icone nom="horloge" [taille]="14" />{{ d.restant < 0 ? 'Délai dépassé' : 'Reste ' + formatDuree(d.restant) }}
                    </span>
                  </a>
                </li>
              }
            </ul>
          }
          <h2 class="sous-titre">Décisions récentes</h2>
          <ul class="liste-nue liste-lignes petit">
            @for (h of historique(); track $index) {
              <li><span class="gras">{{ h.nom }}</span> : {{ h.decision === 'valide' ? 'validé' : 'refusé' }} le {{ h.date | dateFr: 'dateHeure' }}{{ h.motif ? ' (motif : ' + h.motif + ')' : '' }}</li>
            }
          </ul>
        </section>

        @if (selection(); as v) {
          <section class="carte pile-petite detail" aria-labelledby="t-detail">
            <h2 id="t-detail">{{ v.compte.nom }}</h2>
            <dl class="details">
              <dt>Métiers</dt><dd>{{ metiers(v.profil.metiers) }}</dd>
              <dt>Téléphone</dt><dd>{{ v.compte.telephone | telephone }} {{ v.compte.telephoneConfirme ? '(confirmé par WhatsApp)' : '(non confirmé)' }}</dd>
              <dt>Commune</dt><dd>{{ v.compte.commune }}</dd>
              <dt>Envoyé le</dt><dd>{{ v.profil.dossier.soumisLe | dateFr: 'dateHeure' }}</dd>
              @if (echeance(); as e) { <dt>Échéance</dt><dd>{{ e.echeance | dateFr: 'dateHeure' }} ({{ e.restant < 0 ? 'délai dépassé' : 'reste ' + formatDuree(e.restant) + ' ouvrées' }})</dd> }
            </dl>
            @if (alertePhotos()) {
              <p class="encart encart-rouge petit" role="alert">Doublon possible : ce profil utilise des photos déjà présentes sur un autre profil. <a routerLink="/admin/doublons">Voir les doublons</a></p>
            }
            <h3>Justificatifs</h3>
            <ul class="petit">
              @for (j of v.profil.dossier.justificatifs; track j.id) { <li>{{ j.nom }} ({{ j.nature }}) <span class="discret">: fichier factice</span></li> }
            </ul>
            <a [routerLink]="['/professionnels', v.compte.id]" class="petit">Voir sa fiche publique</a>
            @if (v.profil.dossier.statut === 'en_attente') {
              <div class="pile-petite">
                <button type="button" class="btn btn-primaire" (click)="valider(v.compte.id)" data-test="valider-dossier">Valider le dossier</button>
                <form class="pile-petite" (ngSubmit)="refuser(v.compte.id)">
                  <div class="champ">
                    <label for="motif">Motif du refus (obligatoire)</label>
                    <textarea id="motif" name="motif" [(ngModel)]="motif" [attr.aria-invalid]="!!erreur()" aria-describedby="motif-err"></textarea>
                    @if (erreur()) { <span id="motif-err" class="erreur">{{ erreur() }}</span> }
                  </div>
                  <button type="submit" class="btn btn-danger">Refuser le dossier</button>
                </form>
              </div>
            } @else {
              <p class="pastille ton-gris">Dossier déjà traité</p>
            }
          </section>
        }
      </div>
    </div>
  `,
  styles: `.dispo { display: grid; gap: 16px; } @media (min-width: 1000px) { .dispo.avec-detail { grid-template-columns: 1fr 1fr; } }
    .ligne { display: flex; justify-content: space-between; gap: 8px; align-items: center; }
    .choisi { border-color: var(--vert); border-width: 2px; }
    .sous-titre { margin-top: 24px; }`,
})
export class AdminDossiersPage {
  private readonly moderation = inject(Moderation);
  private readonly profils = inject(Profils);
  private readonly comptes = inject(Comptes);
  private readonly horloge = inject(Horloge);
  private readonly retours = inject(Retours);
  readonly id = input<string>();
  protected readonly formatDuree = formatDuree;
  protected readonly erreur = signal('');
  protected motif = '';

  protected readonly enAttente = computed(() =>
    this.moderation.dossiersEnAttente().map((vue) => ({ vue, restant: delaiDossier(vue.profil.dossier.soumisLe!, this.horloge.maintenant()).restant })),
  );
  protected readonly selection = computed(() => (this.id() ? this.profils.vue(this.id()!) : this.moderation.dossiersEnAttente()[0]));
  protected readonly echeance = computed(() => {
    const s = this.selection()?.profil.dossier.soumisLe;
    return s && this.selection()?.profil.dossier.statut === 'en_attente' ? delaiDossier(s, this.horloge.maintenant()) : null;
  });
  protected readonly alertePhotos = computed(() => this.moderation.alertesPhotos().some((a) => a.profils.includes(this.selection()?.compte.id ?? '')));
  protected readonly historique = computed(() =>
    this.profils
      .vues()
      .flatMap((v) => v.profil.dossier.historique.filter((h) => h.decision !== 'soumis').map((h) => ({ ...h, nom: v.compte.nom })))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8),
  );

  protected metiers(m: readonly string[]): string {
    return m.map((x) => libelleMetier(x as never)).join(', ');
  }

  protected async valider(id: string): Promise<void> {
    const ok = await this.retours.confirmer({ titre: 'Valider ce dossier ?', message: 'Le professionnel sera prévenu. Avec un numéro confirmé, il obtient le badge « vérifié ».', confirmer: 'Valider' });
    if (!ok) return;
    const err = this.moderation.validerDossier(id, this.comptes.courant()!.id);
    this.retours.afficher(err ?? 'Dossier validé.', err ? 'erreur' : 'succes');
  }

  protected async refuser(id: string): Promise<void> {
    if (!motifValide(this.motif)) {
      this.erreur.set('Le motif est obligatoire : il sera communiqué au professionnel.');
      return;
    }
    const ok = await this.retours.confirmer({ titre: 'Refuser ce dossier ?', message: `Motif envoyé au professionnel : « ${this.motif.trim()} »`, confirmer: 'Refuser', danger: true });
    if (!ok) return;
    const err = this.moderation.refuserDossier(id, this.comptes.courant()!.id, this.motif);
    this.erreur.set(err ?? '');
    if (!err) {
      this.motif = '';
      this.retours.afficher('Dossier refusé, motif envoyé.');
    }
  }
}
