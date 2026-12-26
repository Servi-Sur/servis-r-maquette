import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { formatDuree } from '../../socle/temps';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { EtatMarketplaceService } from '../etat-marketplace';
import { Signalement } from '../modeles';
import { delaiSignalement } from '../regles/moderation';
import { Moderation, TraitementSignalement } from '../services/moderation.service';
import { Etoiles } from '../ui/reperes.component';

const STATUTS: Record<Signalement['statut'], { texte: string; ton: string }> = {
  ouvert: { texte: 'À traiter', ton: 'ton-ocre' },
  contenu_retire: { texte: 'Contenu retiré', ton: 'ton-gris' },
  compte_suspendu: { texte: 'Compte suspendu', ton: 'ton-rouge' },
  classe: { texte: 'Classé sans suite', ton: 'ton-gris' },
};

/** FP12 : traitement des signalements sous 72 h (retirer, suspendre, classer). */
@Component({
  selector: 'app-admin-signalements',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icone, DateFrPipe, Etoiles],
  template: `
    <div class="pile">
      <h1>Signalements</h1>
      <div class="dispo" [class.avec-detail]="!!selection()">
        <section>
          @if (liste().length === 0) { <p class="vide">Aucun signalement.</p> }
          <ul class="liste-nue pile-petite">
            @for (s of liste(); track s.id) {
              <li>
                <a class="carte carte-lien ligne" [routerLink]="['/admin/signalements', s.id]" [class.choisi]="selection()?.id === s.id">
                  <span class="pile-petite">
                    <span class="gras">{{ typeCible[s.cible.type] }} : {{ titreCible(s) }}</span>
                    <span class="petit">{{ s.motif }} · {{ s.date | dateFr: 'dateHeure' }}</span>
                  </span>
                  <span class="pile-petite" style="text-align:right">
                    <span class="pastille" [class]="'pastille ' + statuts[s.statut].ton">{{ statuts[s.statut].texte }}</span>
                    @if (s.statut === 'ouvert') {
                      <span class="petit"><app-icone nom="horloge" [taille]="14" /> {{ restant(s) }}</span>
                    }
                  </span>
                </a>
              </li>
            }
          </ul>
        </section>

        @if (selection(); as s) {
          <section class="carte pile-petite" aria-labelledby="t-sig">
            <h2 id="t-sig">Signalement du {{ s.date | dateFr: 'dateHeure' }}</h2>
            <dl class="details">
              <dt>Motif</dt><dd>{{ s.motif }}</dd>
              <dt>Signalé par</dt><dd>{{ comptes.nom(s.auteurCompteId) }}</dd>
              <dt>Statut</dt><dd>{{ statuts[s.statut].texte }}</dd>
              @if (s.statut === 'ouvert') { <dt>Délai</dt><dd>{{ restant(s) }} (72 h)</dd> }
            </dl>
            <h3>Contenu signalé</h3>
            @if (avisCible(); as a) {
              <div class="encart pile-petite">
                <div class="rangee"><app-etoiles [note]="a.note" /><span class="petit">par {{ comptes.nom(a.clientCompteId) }} sur {{ comptes.nom(a.proCompteId) }}</span></div>
                <p style="margin:0">« {{ a.commentaire ?? 'sans commentaire' }} »</p>
                @if (a.retire) { <span class="pastille ton-gris">Avis retiré</span> }
              </div>
            } @else if (s.cible.type === 'conversation') {
              <p>Conversation entre {{ titreCible(s) }}. <a [routerLink]="['/admin/conversations', s.cible.id]" data-test="lire-conversation">Lire la conversation signalée</a></p>
              <p class="aide">Vous ne lisez une conversation que parce qu'elle est signalée. Un message ne se supprime pas : suspendez le compte ou classez.</p>
            } @else if (s.cible.type === 'profil') {
              <p><a [routerLink]="['/professionnels', s.cible.id]">Fiche de {{ comptes.nom(s.cible.id) }}</a> ({{ comptes.parId(s.cible.id)?.statut === 'suspendu' ? 'compte suspendu' : 'compte actif' }})</p>
            }
            @if (s.statut === 'ouvert') {
              <div class="champ">
                <label for="commentaire">Note interne (facultatif)</label>
                <textarea id="commentaire" name="commentaire" [(ngModel)]="commentaire"></textarea>
              </div>
              <div class="rangee">
                @if (s.cible.type !== 'conversation') { <button type="button" class="btn btn-danger" (click)="traiter(s, 'retirer')" data-test="retirer-contenu">Retirer le contenu</button> }
                <button type="button" class="btn btn-danger btn-plein" (click)="traiter(s, 'suspendre')">Suspendre le compte de {{ comptes.nom(compteVise(s)) }}</button>
                <button type="button" class="btn btn-neutre" (click)="traiter(s, 'classer')">Classer sans suite</button>
              </div>
            } @else if (s.traitement) {
              <p class="petit">Traité le {{ s.traitement.date | dateFr: 'dateHeure' }} par {{ comptes.nom(s.traitement.par) }}{{ s.traitement.commentaire ? ' : ' + s.traitement.commentaire : '' }}</p>
            }
          </section>
        }
      </div>
    </div>
  `,
  styles: `.dispo { display: grid; gap: 16px; } @media (min-width: 1000px) { .dispo.avec-detail { grid-template-columns: 1fr 1fr; } }
    .ligne { display: flex; justify-content: space-between; gap: 8px; align-items: center; }
    .choisi { border-color: var(--vert); border-width: 2px; }`,
})
export class AdminSignalementsPage {
  private readonly moderation = inject(Moderation);
  private readonly mkt = inject(EtatMarketplaceService);
  protected readonly comptes = inject(Comptes);
  private readonly horloge = inject(Horloge);
  private readonly retours = inject(Retours);
  readonly id = input<string>();
  protected readonly statuts = STATUTS;
  protected commentaire = '';

  protected readonly liste = computed(() => this.moderation.signalements());
  protected readonly selection = computed(() => {
    const id = this.id();
    return id ? this.liste().find((s) => s.id === id) : this.moderation.signalementsOuverts()[0];
  });
  protected readonly avisCible = computed(() => {
    const s = this.selection();
    if (s?.cible.type !== 'avis') return undefined;
    const id = s.cible.id;
    return this.mkt.etat().avis.find((a) => a.id === id);
  });

  protected readonly typeCible: Record<Signalement['cible']['type'], string> = { profil: 'Profil', avis: 'Avis', conversation: 'Conversation' };

  protected titreCible(s: Signalement): string {
    if (s.cible.type === 'profil') return this.comptes.nom(s.cible.id);
    if (s.cible.type === 'conversation') {
      const id = s.cible.id;
      const c = this.mkt.etat().conversations.find((x) => x.id === id);
      return c ? `${this.comptes.nom(c.clientCompteId)} et ${this.comptes.nom(c.proCompteId)}` : 'conversation supprimée';
    }
    const id = s.cible.id;
    const a = this.mkt.etat().avis.find((x) => x.id === id);
    return a ? `${a.note}/5 sur ${this.comptes.nom(a.proCompteId)}` : 'avis supprimé';
  }

  protected compteVise(s: Signalement): string {
    return this.moderation.compteVise(s) ?? '';
  }

  protected restant(s: Signalement): string {
    const r = delaiSignalement(s.date, this.horloge.maintenant()).restant;
    return r < 0 ? 'Délai dépassé' : `Reste ${formatDuree(r)}`;
  }

  protected async traiter(s: Signalement, action: TraitementSignalement): Promise<void> {
    const textes = {
      retirer: { titre: 'Retirer ce contenu ?', message: 'Il ne sera plus visible sur la marketplace.', confirmer: 'Retirer' },
      suspendre: { titre: `Suspendre le compte de ${this.comptes.nom(this.compteVise(s))} ?`, message: 'Le compte ne pourra plus être utilisé et son profil disparaît des recherches.', confirmer: 'Suspendre' },
      classer: { titre: 'Classer sans suite ?', message: 'Le contenu reste en ligne.', confirmer: 'Classer' },
    }[action];
    const ok = await this.retours.confirmer({ ...textes, danger: action !== 'classer' });
    if (!ok) return;
    const err = this.moderation.traiter(s.id, action, this.comptes.courant()!.id, this.commentaire);
    this.commentaire = '';
    this.retours.afficher(err ?? 'Signalement traité.', err ? 'erreur' : 'succes');
  }
}
