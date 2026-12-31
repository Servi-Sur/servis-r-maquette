import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Comptes } from '../../socle/comptes.service';
import { DateFrPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { AvisService } from '../services/avis.service';
import { Profils } from '../services/profils.service';
import { Etoiles, ReputationComponent } from '../ui/reperes.component';
import { Signaler } from '../ui/signaler.component';

/** Avis reçus et droit de réponse (R5) : le professionnel ne peut ni modifier ni supprimer un avis. */
@Component({
  selector: 'app-pro-avis',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DateFrPipe, Etoiles, ReputationComponent, Signaler],
  template: `
    <div class="pile">
      <h1>Mes avis</h1>
      @if (vue(); as v) { <app-reputation [r]="v.reputation" /> }
      <p class="encart encart-bleu petit">Vous pouvez répondre une fois à chaque avis. Vous ne pouvez ni le modifier ni le supprimer. Un avis insultant ou faux peut être signalé à la modération.</p>
      @if (avis().length === 0) {
        <p class="vide">Pas encore d'avis. Les avis arrivent quand vos clients confirment une prestation.</p>
      } @else {
        <ul class="liste-nue pile-petite">
          @for (a of avis(); track a.id) {
            <li class="carte pile-petite">
              <div class="rangee"><app-etoiles [note]="a.note" /><span class="gras">{{ comptes.nom(a.clientCompteId) }}</span><span class="petit discret">{{ a.date | dateFr }}</span></div>
              @if (a.commentaire) { <p style="margin:0">{{ a.commentaire }}</p> } @else { <p class="discret petit" style="margin:0">Sans commentaire.</p> }
              @if (a.reponse) {
                <p class="petit" style="margin:0"><span class="gras">Votre réponse ({{ a.reponse.date | dateFr }}) :</span> {{ a.reponse.texte }}</p>
              } @else {
                <form class="pile-petite" (ngSubmit)="repondre(a.id)">
                  <div class="champ">
                    <label [for]="'rep-' + a.id">Répondre publiquement</label>
                    <textarea [id]="'rep-' + a.id" [name]="'rep-' + a.id" [(ngModel)]="reponses[a.id]"></textarea>
                  </div>
                  <button type="submit" class="btn">Publier ma réponse</button>
                </form>
              }
              <app-signaler class="signaler" [cible]="{ type: 'avis', id: a.id }" libelle="cet avis" />
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `.signaler { display: block; margin-top: 8px; }`,
})
export class ProAvisPage {
  private readonly avisService = inject(AvisService);
  private readonly profils = inject(Profils);
  protected readonly comptes = inject(Comptes);
  private readonly retours = inject(Retours);
  protected reponses: Record<string, string> = {};
  protected readonly avis = computed(() => this.avisService.duPro(this.comptes.courant()?.id ?? ''));
  protected readonly vue = computed(() => this.profils.vue(this.comptes.courant()?.id ?? ''));

  protected repondre(avisId: string): void {
    const id = this.comptes.courant()?.id;
    if (!id) return;
    const err = this.avisService.repondre(avisId, id, this.reponses[avisId] ?? '');
    this.retours.afficher(err ?? 'Réponse publiée.', err ? 'erreur' : 'succes');
  }
}
