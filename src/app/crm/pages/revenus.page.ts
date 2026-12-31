import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Devise } from '../../socle/evenements';
import { DateFrPipe, MontantPipe } from '../../socle/ui/pipes';
import { revenusParMois, totauxParDevise } from '../regles/revenus';
import { Crm } from '../services/crm.service';

/** FP9 : facturé et encaissé par mois et par devise. CDF et USD ne sont jamais additionnés (R12). */
@Component({
  selector: 'app-revenus',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DateFrPipe, MontantPipe],
  template: `
    <div class="pile">
      <h1>Revenus</h1>
      <p class="encart encart-bleu petit">Les francs congolais et les dollars sont suivis séparément : ils ne sont jamais additionnés. L'encaissé correspond aux encaissements que vous avez déclarés.</p>
      <div class="grille devises">
        @for (dv of devises; track dv) {
          <section class="carte pile-petite" [attr.aria-labelledby]="'t-' + dv">
            <h2 [id]="'t-' + dv">En {{ dv === 'CDF' ? 'francs congolais (FC)' : 'dollars (USD)' }}</h2>
            <div class="chiffres">
              <div><p class="petit discret">Facturé au total</p><p class="valeur nombre">{{ totaux()[dv].facture | montant: dv }}</p></div>
              <div><p class="petit discret">Encaissé</p><p class="valeur nombre">{{ totaux()[dv].encaisse | montant: dv }}</p></div>
              <div><p class="petit discret">Reste à encaisser</p><p class="valeur nombre">{{ totaux()[dv].aEncaisser | montant: dv }}</p></div>
            </div>
            @if (lignes(dv).length === 0) { <p class="discret">Aucune facture dans cette devise.</p> }
            @else {
              <div class="tableau-conteneur"><table class="tableau" role="table">
                <caption class="visuellement-cache">Revenus par mois en {{ dv }}</caption>
                <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Mois</th><th role="columnheader" scope="col" class="droite">Facturé</th><th role="columnheader" scope="col" class="droite">Encaissé</th><th role="columnheader" scope="col"><span class="visuellement-cache">Part encaissée</span></th></tr></thead>
                <tbody role="rowgroup">
                  @for (l of lignes(dv); track l.mois) {
                    <tr role="row">
                      <td role="cell" data-nom="Mois">{{ l.mois + '-01' | dateFr: 'mois' }}</td>
                      <td role="cell" data-nom="Facturé" class="droite nombre">{{ l.facture | montant: dv }}</td>
                      <td role="cell" data-nom="Encaissé" class="droite nombre">{{ l.encaisse | montant: dv }}</td>
                      <td role="cell" data-nom="Part encaissée" class="barre-cellule"><span class="barre" [style.width.%]="largeur(dv, l.encaisse)" aria-hidden="true"></span></td>
                    </tr>
                  }
                </tbody>
              </table></div>
            }
          </section>
        }
      </div>
    </div>
  `,
  styles: `@media (min-width: 1100px) { .devises { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .chiffres { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px; }
    .chiffres p { margin: 0; } .valeur { font-size: 1.125rem; font-weight: 600; }
    .barre-cellule { width: 30%; vertical-align: middle; }
    .barre { display: block; height: 10px; background: var(--vert); border-radius: 4px; min-width: 2px; }
    @media screen and (max-width: 719px) { .barre-cellule { width: auto; } .barre { margin-top: 5px; } }`,
})
export class RevenusPage {
  private readonly crm = inject(Crm);
  protected readonly devises: Devise[] = ['CDF', 'USD'];
  protected readonly totaux = computed(() => totauxParDevise(this.crm.factures()));
  private readonly parDevise = computed(() => ({ CDF: revenusParMois(this.crm.factures(), 'CDF'), USD: revenusParMois(this.crm.factures(), 'USD') }));

  protected lignes(d: Devise) {
    return this.parDevise()[d];
  }
  protected largeur(d: Devise, v: number): number {
    const max = Math.max(...this.parDevise()[d].map((l) => Math.max(l.facture, l.encaisse)), 1);
    return Math.round((v / max) * 100);
  }
}
