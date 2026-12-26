import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Icone } from '../../socle/ui/icone.component';
import { VueDocument, vueDevis, vueFacture } from '../regles/vue-document';
import { DocumentImprimable } from '../ui/document.component';
import { Crm } from '../services/crm.service';


/** Aperçu imprimable (feuille de style d'impression) : « Enregistrer en PDF » depuis le navigateur. */
@Component({
  selector: 'app-apercu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse, Icone, DocumentImprimable],
  template: `
    @if (refuse()) {
      <app-acces-refuse message="Ce document appartient à un autre professionnel." retour="/espace-pro/devis" />
    } @else if (v(); as v) {
      <div class="pile">
        <div class="rangee non-imprime">
          <a class="btn btn-neutre" [routerLink]="retour()"><app-icone nom="gauche" />Retour</a>
          <button type="button" class="btn btn-primaire" (click)="imprimer()"><app-icone nom="imprimer" />Imprimer ou enregistrer en PDF</button>
        </div>
        <p class="aide non-imprime">Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF ». Seul le document est imprimé.</p>
        <app-document [vue]="v" />
      </div>
    }
  `,
})
export class ApercuPage {
  private readonly crm = inject(Crm);
  private readonly comptes = inject(Comptes);
  readonly type = input.required<string>();
  readonly id = input.required<string>();

  private readonly acces = computed(() => (this.type() === 'facture' ? this.crm.uneFacture(this.id()) : this.crm.unDevis(this.id())));
  protected readonly refuse = computed(() => this.acces().statut === 'refuse');
  protected readonly retour = computed(() => `/espace-pro/${this.type() === 'facture' ? 'factures' : 'devis'}/${this.id()}`);
  protected readonly v = computed<VueDocument | null>(() => {
    const a = this.acces();
    if (a.statut !== 'ok') return null;
    if (this.type() === 'facture' && 'emiseLe' in a.valeur) return vueFacture(a.valeur);
    const d = a.valeur as ReturnType<Crm['devis']>[number];
    const fiche = this.crm.etat().fiches.find((x) => x.id === d.ficheId);
    return vueDevis(d, this.comptes.parId(d.proCompteId), fiche, this.crm.parametresDe(d.proCompteId).immatriculation);
  });

  protected imprimer(): void {
    window.print();
  }
}
