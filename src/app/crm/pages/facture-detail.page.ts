import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe, MontantPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { Facture } from '../modeles';
import { Crm } from '../services/crm.service';

/** Facture émise : lecture seule (R10), encaissement déclaré par le professionnel (R13). */
@Component({
  selector: 'app-facture-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse, Icone, DateFrPipe, MontantPipe],
  template: `
    @switch (acces().statut) {
      @case ('refuse') { <app-acces-refuse message="Cette facture appartient à un autre professionnel." retour="/espace-pro/devis" /> }
      @case ('introuvable') { <p class="vide">Facture introuvable.</p> }
      @default {
        @if (f(); as f) {
          <div class="pile">
            <p class="fil"><a routerLink="/espace-pro/devis" [queryParams]="{ onglet: 'factures' }">Factures</a></p>
            <div class="titre-page">
              <h1>Facture {{ f.numero }}</h1>
              <span class="pastille" [class.ton-vert]="f.encaisseLe" [class.ton-ocre]="!f.encaisseLe"><app-icone [nom]="f.encaisseLe ? 'check' : 'sablier'" [taille]="14" />{{ f.encaisseLe ? 'Encaissée le ' + (f.encaisseLe | dateFr) : 'À encaisser' }}</span>
            </div>
            <p class="encart encart-bleu petit">Facture émise le {{ f.emiseLe | dateFr }} : elle ne peut plus être modifiée.
              @if (f.devisId) { Elle reprend le <a [routerLink]="['/espace-pro/devis', f.devisId]">devis accepté</a>, sans ressaisie. }</p>
            <section class="carte pile-petite">
              <dl class="details">
                <dt>Client</dt><dd><a [routerLink]="['/espace-pro/clients', f.ficheId]">{{ f.client.nom }}</a></dd>
                <dt>Objet</dt><dd>{{ f.objet }}</dd>
                <dt>Immatriculation</dt><dd>{{ f.emetteur.immatriculation ?? 'aucune (facultative)' }}</dd>
              </dl>
              <div class="tableau-conteneur">
                <table class="tableau" role="table">
                  <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Désignation</th><th role="columnheader" scope="col" class="droite">Qté</th><th role="columnheader" scope="col" class="droite">Prix unitaire</th><th role="columnheader" scope="col" class="droite">Montant</th></tr></thead>
                  <tbody role="rowgroup">
                    @for (l of f.lignes; track $index) {
                      <tr role="row"><td role="cell" data-nom="Désignation">{{ l.libelle }}</td><td role="cell" data-nom="Quantité" class="droite">{{ l.quantite }}</td><td role="cell" data-nom="Prix unitaire" class="droite nombre">{{ l.prixUnitaire | montant: f.devise }}</td><td role="cell" data-nom="Montant" class="droite nombre">{{ l.quantite * l.prixUnitaire | montant: f.devise }}</td></tr>
                    }
                  </tbody>
                  <tfoot role="rowgroup"><tr role="row"><th role="cell" colspan="3" class="droite">Total</th><th role="cell" class="droite nombre">{{ f.total | montant: f.devise }}</th></tr></tfoot>
                </table>
              </div>
            </section>
            <section class="rangee" aria-label="Actions">
              @if (!f.encaisseLe) {
                <button type="button" class="btn btn-primaire" (click)="encaisser(f)" data-test="encaisser"><app-icone nom="argent" />Déclarer l'encaissement</button>
              }
              <a class="btn btn-neutre" [routerLink]="['/espace-pro/documents/facture', f.id, 'apercu']"><app-icone nom="imprimer" />Aperçu et PDF</a>
              <a class="btn btn-neutre" [routerLink]="['/espace-pro/partage', 'facture', id()]" data-test="partager-whatsapp"><app-icone nom="partager" />Partager sur WhatsApp</a>
            </section>
            <p class="aide">Le client vous paie directement (espèces ou mobile money). Servisûr ne manipule pas d'argent : vous déclarez l'encaissement.</p>
          </div>
        }
      }
    }
  `,
})
export class FactureDetailPage {
  private readonly crm = inject(Crm);
  private readonly retours = inject(Retours);
  readonly id = input.required<string>();
  protected readonly acces = computed(() => this.crm.uneFacture(this.id()));
  protected readonly f = computed(() => {
    const a = this.acces();
    return a.statut === 'ok' ? a.valeur : null;
  });

  protected async encaisser(f: Facture): Promise<void> {
    const ok = await this.retours.confirmer({
      titre: `Déclarer l'encaissement de ${f.numero} ?`,
      message: 'Confirmez que le client vous a payé la totalité. Cette déclaration est définitive.',
      confirmer: 'Déclarer encaissée',
    });
    if (!ok) return;
    const err = this.crm.declarerEncaissement(f.id);
    this.retours.afficher(err ?? 'Encaissement déclaré. Il apparaît dans vos revenus.', err ? 'erreur' : 'succes');
  }

}
