import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icone } from '../../socle/ui/icone.component';
import { Devis, StatutRdv } from '../modeles';

const DEVIS = {
  brouillon: { texte: 'Brouillon', ton: 'ton-gris', icone: 'crayon' },
  envoye: { texte: 'Envoyé, sans réponse', ton: 'ton-bleu', icone: 'sablier' },
  accepte: { texte: 'Accepté', ton: 'ton-vert', icone: 'check' },
  refuse: { texte: 'Refusé', ton: 'ton-rouge', icone: 'croix' },
  modification_demandee: { texte: 'Modification demandée', ton: 'ton-ocre', icone: 'crayon' },
} as const;

@Component({
  selector: 'app-statut-devis',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  template: `<span class="pastille" [class]="'pastille ' + s().ton"><app-icone [nom]="s().icone" [taille]="14" />{{ texte() }}</span>`,
})
export class StatutDevisComponent {
  readonly devis = input.required<Pick<Devis, 'statut' | 'factureId' | 'remplacePar'>>();
  protected readonly s = computed(() => (this.devis().remplacePar ? { texte: 'Remplacé par une nouvelle version', ton: 'ton-gris', icone: 'document' } : DEVIS[this.devis().statut]));
  protected readonly texte = computed(() => (this.devis().factureId ? 'Facturé' : this.s().texte));
}

const RDV = {
  prevu: { texte: 'Prévu', ton: 'ton-bleu', icone: 'calendrier' },
  termine: { texte: 'Terminé', ton: 'ton-vert', icone: 'check' },
  annule: { texte: 'Annulé', ton: 'ton-gris', icone: 'croix' },
} as const;

@Component({
  selector: 'app-statut-rdv',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  template: `<span class="pastille" [class]="'pastille ' + s().ton"><app-icone [nom]="s().icone" [taille]="14" />{{ s().texte }}</span>`,
})
export class StatutRdvComponent {
  readonly statut = input.required<StatutRdv>();
  protected readonly s = computed(() => RDV[this.statut()]);
}
