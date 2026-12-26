import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Prestations } from '../marketplace/services/prestations.service';
import { StatutPrestationComponent } from '../marketplace/ui/reperes.component';
import { Comptes } from '../socle/comptes.service';
import { DateFrPipe } from '../socle/ui/pipes';

/** FP4 côté professionnel : demandes reçues et leur statut. */
@Component({
  selector: 'app-pro-demandes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DateFrPipe, StatutPrestationComponent],
  template: `
    <div class="pile">
      <h1>Demandes reçues</h1>
      <div class="onglets" role="tablist">
        @for (o of onglets; track o.code) {
          <button type="button" role="tab" [attr.aria-selected]="onglet() === o.code" (click)="onglet.set(o.code)">{{ o.libelle }} ({{ compte(o.code) }})</button>
        }
      </div>
      @if (liste().length === 0) { <p class="vide">Aucune demande ici.</p> }
      <ul class="liste-nue pile-petite" data-test="demandes-recues">
        @for (p of liste(); track p.id) {
          <li>
            <a class="carte carte-lien ligne" [routerLink]="['/espace-pro/demandes', p.id]">
              <span class="pile-petite">
                <span class="gras">{{ comptes.nom(p.clientCompteId) }}</span>
                <span>{{ p.besoin }}</span>
                <span class="petit discret">{{ p.commune }}, {{ p.quartier }} · {{ p.datePrevue | dateFr: 'dateHeure' }}</span>
              </span>
              <app-statut-prestation [statut]="p.statut" />
            </a>
          </li>
        }
      </ul>
    </div>
  `,
  styles: `.ligne { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }`,
})
export class ProDemandesPage {
  protected readonly comptes = inject(Comptes);
  private readonly prestations = inject(Prestations);
  protected readonly onglets = [
    { code: 'attente', libelle: 'À traiter' },
    { code: 'en_cours', libelle: 'En cours' },
    { code: 'terminees', libelle: 'Terminées' },
    { code: 'toutes', libelle: 'Toutes' },
  ] as const;
  protected readonly onglet = signal<'attente' | 'en_cours' | 'terminees' | 'toutes'>('attente');
  private readonly toutes = computed(() => this.prestations.duPro(this.comptes.courant()?.id ?? ''));

  private filtre(o: string) {
    const groupes: Record<string, string[]> = {
      attente: ['envoyee'],
      en_cours: ['acceptee', 'realisee'],
      terminees: ['confirmee', 'refusee', 'annulee'],
    };
    return this.toutes().filter((p) => o === 'toutes' || groupes[o].includes(p.statut));
  }
  protected readonly liste = computed(() => this.filtre(this.onglet()));
  protected compte(o: string): number {
    return this.filtre(o).length;
  }
}
