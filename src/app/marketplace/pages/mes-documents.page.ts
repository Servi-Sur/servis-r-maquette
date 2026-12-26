import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Comptes } from '../../socle/comptes.service';
import { DocumentPartage } from '../../socle/evenements';
import { DateFrPipe, MontantPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { DocumentsClient } from '../services/documents-client.service';

const STATUTS: Record<string, { texte: string; ton: string }> = {
  envoye: { texte: 'En attente de votre réponse', ton: 'ton-bleu' },
  accepte: { texte: 'Accepté', ton: 'ton-vert' },
  refuse: { texte: 'Refusé', ton: 'ton-gris' },
  emise: { texte: 'À payer au professionnel', ton: 'ton-ocre' },
  encaissee: { texte: 'Payée', ton: 'ton-vert' },
};

/** Devis et factures reçus par le client qui a un compte (FP8, acceptation du devis depuis son espace). */
@Component({
  selector: 'app-mes-documents',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DateFrPipe, MontantPipe],
  template: `
    <div class="conteneur conteneur-etroit pile">
      <h1>Mes devis et factures</h1>
      <p class="discret petit">Les documents que vos professionnels vous ont transmis. Vous payez directement le professionnel : Servisûr ne manipule pas d'argent.</p>
      @if (liste().length === 0) {
        <p class="vide">Aucun document reçu pour le moment.</p>
      } @else {
        <ul class="liste-nue pile-petite" data-test="mes-documents">
          @for (d of liste(); track d.id) {
            <li class="carte pile-petite">
              <div class="rangee-espacee">
                <h2 style="margin:0;font-size:1.05rem">{{ d.type === 'devis' ? 'Devis' : 'Facture' }} {{ d.numero }}</h2>
                <span class="pastille" [class]="'pastille ' + (statuts[d.statut]?.ton ?? 'ton-gris')">{{ statuts[d.statut]?.texte ?? d.statut }}</span>
              </div>
              <p class="petit" style="margin:0">{{ d.proNom }} · {{ d.date | dateFr }}</p>
              <ul class="petit">
                @for (l of d.lignes; track $index) { <li>{{ l.libelle }} : {{ l.quantite }} × {{ l.prixUnitaire | montant: d.devise }}</li> }
              </ul>
              <p class="gras nombre" style="margin:0">Total : {{ d.total | montant: d.devise }}</p>
              @if (d.type === 'devis' && d.statut === 'envoye') {
                <div class="rangee">
                  <button type="button" class="btn btn-primaire" (click)="repondre(d, true)" data-test="accepter-devis">Accepter le devis</button>
                  <button type="button" class="btn btn-danger" (click)="repondre(d, false)">Refuser</button>
                </div>
              }
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class MesDocumentsPage {
  private readonly docs = inject(DocumentsClient);
  private readonly comptes = inject(Comptes);
  private readonly retours = inject(Retours);
  protected readonly statuts = STATUTS;
  protected readonly liste = computed(() => {
    const id = this.comptes.courant()?.id;
    return id ? this.docs.duClient(id) : [];
  });

  protected async repondre(d: DocumentPartage, accepte: boolean): Promise<void> {
    const moi = this.comptes.courant();
    if (!moi) return;
    const ok = await this.retours.confirmer({
      titre: accepte ? `Accepter le devis ${d.numero} ?` : `Refuser le devis ${d.numero} ?`,
      message: accepte ? 'Le professionnel sera prévenu et pourra établir la facture.' : 'Le professionnel sera prévenu.',
      confirmer: accepte ? 'Accepter' : 'Refuser',
      danger: !accepte,
    });
    if (!ok) return;
    const erreur = this.docs.repondreDevis(d.id, moi.id, accepte);
    this.retours.afficher(erreur ?? (accepte ? 'Devis accepté.' : 'Devis refusé.'), erreur ? 'erreur' : 'succes');
  }
}
