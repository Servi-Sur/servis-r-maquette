import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Comptes } from '../../socle/comptes.service';
import { DocumentPartage } from '../../socle/evenements';
import { DateFrPipe, MontantPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { DocumentsClient } from '../services/documents-client.service';

const STATUTS: Record<string, { texte: string; ton: string }> = {
  envoye: { texte: 'En attente de votre réponse', ton: 'ton-bleu' },
  accepte: { texte: 'Accepté', ton: 'ton-vert' },
  refuse: { texte: 'Refusé', ton: 'ton-gris' },
  modification_demandee: { texte: 'Modification demandée', ton: 'ton-ocre' },
  emise: { texte: 'À payer au professionnel', ton: 'ton-ocre' },
  encaissee: { texte: 'Payée', ton: 'ton-vert' },
};

/** Devis et factures reçus par le client qui a un compte (FP8, acceptation du devis depuis son espace). */
@Component({
  selector: 'app-mes-documents',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DateFrPipe, MontantPipe],
  styles: `.cible { border-color: var(--vert); border-width: 2px; }`,
  template: `
    <div class="conteneur conteneur-etroit pile">
      <h1>Mes devis et factures</h1>
      <p class="discret petit">Les documents que vos professionnels vous ont transmis. Vous payez directement le professionnel : Servisûr ne manipule pas d'argent.</p>
      @if (liste().length === 0) {
        <p class="vide">Aucun document reçu pour le moment.</p>
      } @else {
        <ul class="liste-nue pile-petite" data-test="mes-documents">
          @for (d of liste(); track d.id) {
            <li class="carte pile-petite" [class.cible]="d.id === devisParam()" [attr.id]="'doc-' + d.id" [attr.data-test]="'document-' + d.id">
              <div class="rangee-espacee">
                <h2 style="margin:0;font-size:1rem">{{ d.type === 'devis' ? 'Devis' : 'Facture' }} {{ d.numero }}@if ((d.version ?? 1) > 1) { <span class="discret">, version {{ d.version }}</span> }</h2>
                @if (docs.remplacant(d.id)) {
                  <span class="pastille ton-gris">Ancienne version</span>
                } @else {
                  <span class="pastille" [class]="'pastille ' + (statuts[d.statut]?.ton ?? 'ton-gris')">{{ statuts[d.statut]?.texte ?? d.statut }}</span>
                }
              </div>
              @if (docs.remplacant(d.id)) {
                <p class="petit encart encart-bleu" style="margin:0" data-test="ancienne-version">Version remplacée, en lecture seule : elle ne peut plus être acceptée. Répondez à la dernière version.</p>
              }
              <p class="petit" style="margin:0">{{ d.proNom }} · {{ d.date | dateFr }}</p>
              <ul class="petit">
                @for (l of d.lignes; track $index) { <li>{{ l.libelle }} : {{ l.quantite }} × {{ l.prixUnitaire | montant: d.devise }}</li> }
              </ul>
              <p class="gras nombre" style="margin:0">Total : {{ d.total | montant: d.devise }}</p>
              @if (docs.attendReponse(d)) {
                <p class="aide" style="margin:0">Accepter ce devis, c'est vous mettre d'accord sur le prix.</p>
                <div class="rangee">
                  <button type="button" class="btn btn-primaire" (click)="repondre(d, true)" data-test="accepter-devis">Accepter le devis</button>
                  <button type="button" class="btn" (click)="ouvrirModif(d.id)" [attr.aria-expanded]="modif() === d.id" data-test="demander-modification">Demander une modification</button>
                  <button type="button" class="btn btn-danger" (click)="repondre(d, false)">Refuser</button>
                </div>
                @if (modif() === d.id) {
                  <form class="pile-petite" (ngSubmit)="envoyerModif(d)">
                    <div class="champ">
                      <label [for]="'modif-' + d.id">Ce qu'il faut modifier (obligatoire)</label>
                      <textarea [id]="'modif-' + d.id" name="commentaire" [(ngModel)]="commentaire" [attr.aria-invalid]="!!erreurModif()" [attr.aria-describedby]="'err-' + d.id" data-test="commentaire-modification"></textarea>
                      @if (erreurModif()) { <span [id]="'err-' + d.id" class="erreur">{{ erreurModif() }}</span> }
                    </div>
                    <button type="submit" class="btn btn-primaire" data-test="envoyer-modification">Envoyer la demande de modification</button>
                    <p class="aide" style="margin:0">Le professionnel enverra une nouvelle version. Celle-ci restera consultable.</p>
                  </form>
                }
              }
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class MesDocumentsPage {
  protected readonly docs = inject(DocumentsClient);
  /** Ouverte depuis une étape de la conversation : le devis concerné est mis en avant. */
  readonly devisParam = input<string | undefined>(undefined, { alias: 'devis' });
  protected readonly modif = signal<string | null>(null);
  protected readonly erreurModif = signal('');
  protected commentaire = '';

  constructor() {
    effect(() => {
      const id = this.devisParam();
      if (id) untracked(() => setTimeout(() => document.getElementById('doc-' + id)?.scrollIntoView({ block: 'center' }), 0));
    });
  }

  protected ouvrirModif(id: string): void {
    this.modif.set(this.modif() === id ? null : id);
    this.erreurModif.set('');
    this.commentaire = '';
  }

  protected envoyerModif(d: DocumentPartage): void {
    const moi = this.comptes.courant();
    if (!moi) return;
    const err = this.docs.demanderModification(d.id, moi.id, this.commentaire);
    this.erreurModif.set(err ?? '');
    if (err) return;
    this.modif.set(null);
    this.retours.afficher('Demande de modification envoyée. Le professionnel va préparer une nouvelle version.');
  }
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
