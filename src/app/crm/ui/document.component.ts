import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DateFrPipe, MontantPipe, TelephonePipe } from '../../socle/ui/pipes';
import { VueDocument } from '../regles/vue-document';

/** Un devis ou une facture, mis en page pour l'écran et l'impression (« Enregistrer en PDF »). */
@Component({
  selector: 'app-document',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DateFrPipe, MontantPipe, TelephonePipe],
  template: `
    @let v = vue();
    <article class="carte document-imprimable feuille" [attr.aria-label]="v.titre + ' ' + v.numero">
      <header class="doc-tete">
        <div>
          <img src="images/logo.svg" alt="Servisûr" class="logo" width="120" height="36" />
          <p class="petit discret">Document établi avec Servisûr Pro</p>
        </div>
        <div class="droite">
          <h1>{{ v.titre }}</h1>
          <p class="gras">N° {{ v.numero }}</p>
          <p>Date : {{ v.date | dateFr: 'court' }}</p>
        </div>
      </header>
      <div class="parties">
        <div><p class="petit discret">Émetteur</p><p class="gras">{{ v.emetteur.nom }}</p><p>{{ v.emetteur.telephone | telephone }}</p><p>{{ v.emetteur.commune }}, Kinshasa</p>
          @if (v.emetteur.immatriculation) { <p>Immatriculation : {{ v.emetteur.immatriculation }}</p> }</div>
        <div><p class="petit discret">Client</p><p class="gras">{{ v.client.nom }}</p><p>{{ v.client.telephone | telephone }}</p><p>{{ v.client.commune }}, Kinshasa</p></div>
      </div>
      <p><span class="gras">Objet :</span> {{ v.objet }}</p>
      <div class="defile">
        <table class="tableau">
          <thead><tr><th>Désignation</th><th class="droite">Qté</th><th class="droite">Prix unitaire</th><th class="droite">Montant</th></tr></thead>
          <tbody>
            @for (l of v.lignes; track $index) {
              <tr><td>{{ l.libelle }}</td><td class="droite">{{ l.quantite }}</td><td class="droite nombre">{{ l.prixUnitaire | montant: v.devise }}</td><td class="droite nombre">{{ l.quantite * l.prixUnitaire | montant: v.devise }}</td></tr>
            }
          </tbody>
          <tfoot><tr><th colspan="3" class="droite">Total ({{ v.devise === 'USD' ? 'dollars US' : 'francs congolais' }})</th><th class="droite nombre">{{ v.total | montant: v.devise }}</th></tr></tfoot>
        </table>
      </div>
      <p class="petit">{{ v.mention }}</p>
      <p class="petit discret">Maquette : document fictif, sans valeur.</p>
    </article>
  `,
  styles: `.feuille { max-width: 800px; margin: 0 auto; padding: 24px; }
    .doc-tete { display: flex; justify-content: space-between; gap: 16px; border-bottom: 2px solid var(--vert); padding-bottom: 12px; margin-bottom: 16px; flex-wrap: wrap; }
    .doc-tete p, .parties p { margin: 0; }
    .doc-tete h1 { margin: 0; color: var(--vert); }
    .droite { text-align: right; }
    .logo { height: 36px; width: auto; }
    .parties { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 16px; }
    .defile { overflow-x: auto; }`,
})
export class DocumentImprimable {
  readonly vue = input.required<VueDocument>();
}
