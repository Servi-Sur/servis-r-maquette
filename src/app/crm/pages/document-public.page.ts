import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe } from '../../socle/ui/pipes';
import { DUREE_LIEN_JOURS } from '../regles/partage';
import { Crm } from '../services/crm.service';
import { DocumentImprimable } from '../ui/document.component';

/** Vue publique d'un document partagé par lien temporaire, lisible sans compte (R15). */
@Component({
  selector: 'app-document-public',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DocumentImprimable, Icone, DateFrPipe],
  template: `
    <div class="conteneur pile">
      @switch (lecture().statut) {
        @case ('valide') {
          @if (lecture(); as l) { @if (l.statut === 'valide') {
            <p class="encart encart-bleu non-imprime" data-test="document-public">
              Document partagé par {{ l.vue.emetteur.nom }} avec Servisûr Pro. Lien valable jusqu'au {{ l.lien.expireLe | dateFr: 'date' }}. Aucun compte n'est nécessaire.
            </p>
            <div class="rangee non-imprime">
              <button type="button" class="btn btn-primaire" (click)="imprimer()"><app-icone nom="imprimer" />Imprimer ou enregistrer en PDF</button>
            </div>
            <app-document [vue]="l.vue" />
          } }
        }
        @case ('expire') {
          @if (lecture(); as l) { @if (l.statut === 'expire') {
            <section class="carte pile-petite" data-test="lien-expire">
              <h1><app-icone nom="sablier" />Ce lien a expiré</h1>
              <p>Pour protéger les informations du document, un lien de partage ne dure que {{ duree }} jours.
                Ce lien a expiré le {{ l.lien.expireLe | dateFr: 'date' }}.</p>
              <p>Demandez à {{ l.proNom }} de vous renvoyer le document.</p>
            </section>
          } }
        }
        @default {
          <section class="carte pile-petite">
            <h1>Lien introuvable</h1>
            <p>Ce lien ne correspond à aucun document. Vérifiez qu'il est complet.</p>
          </section>
        }
      }
    </div>
  `,
})
export class DocumentPublicPage {
  private readonly crm = inject(Crm);
  readonly jeton = input.required<string>();
  protected readonly duree = DUREE_LIEN_JOURS;
  protected readonly lecture = computed(() => this.crm.lirePartage(this.jeton()));

  protected imprimer(): void {
    window.print();
  }
}
