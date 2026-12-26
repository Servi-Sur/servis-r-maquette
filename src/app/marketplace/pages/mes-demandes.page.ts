import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { Reseau } from '../../socle/reseau.service';
import { DateFrPipe } from '../../socle/ui/pipes';
import { Prestations } from '../services/prestations.service';
import { StatutPrestationComponent } from '../ui/reperes.component';

@Component({
  selector: 'app-mes-demandes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DateFrPipe, StatutPrestationComponent],
  template: `
    <div class="conteneur conteneur-etroit pile">
      <div class="titre-page"><h1>Mes demandes</h1><a class="btn" routerLink="/">Nouvelle recherche</a></div>
      @if (attente().length) {
        <div class="encart encart-ocre" role="status">
          <p class="gras" style="margin:0">En attente du réseau</p>
          <ul class="petit" style="margin:0">@for (a of attente(); track a.cle) { <li>{{ a.description }}</li> }</ul>
        </div>
      }
      @if (liste().length === 0) {
        <div class="vide"><p>Vous n'avez encore envoyé aucune demande.</p><a class="btn btn-primaire" routerLink="/">Trouver un professionnel</a></div>
      } @else {
        <ul class="liste-nue pile-petite" data-test="mes-demandes">
          @for (p of liste(); track p.id) {
            <li>
              <a class="carte carte-lien ligne" [routerLink]="['/mes-demandes', p.id]">
                <span class="pile-petite">
                  <span class="gras">{{ nom(p.proCompteId) }}</span>
                  <span class="petit">{{ p.besoin }}</span>
                  <span class="petit discret">Prévue le {{ p.datePrevue | dateFr: 'dateHeure' }}</span>
                </span>
                <app-statut-prestation [statut]="p.statut" />
              </a>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `.ligne { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }`,
})
export class MesDemandesPage {
  private readonly prestations = inject(Prestations);
  private readonly comptes = inject(Comptes);
  private readonly reseau = inject(Reseau);
  protected readonly liste = computed(() => {
    const id = this.comptes.courant()?.id;
    return id ? this.prestations.duClient(id) : [];
  });
  protected readonly attente = computed(() => this.reseau.fileAttente().filter((a) => a.type === 'marketplace.envoyerDemande'));
  protected nom(id: string): string {
    return this.comptes.nom(id);
  }
}
