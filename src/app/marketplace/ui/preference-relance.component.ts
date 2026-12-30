import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Comptes } from '../../socle/comptes.service';
import { Retours } from '../../socle/ui/retours.service';
import { Messagerie } from '../services/messagerie.service';

/** R21 : autoriser la relance sur WhatsApp avant l'acceptation d'une demande. Décoché par défaut. */
@Component({
  selector: 'app-preference-relance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (moi(); as c) {
      <label class="case">
        <input id="relance-avant" type="checkbox" [checked]="active()" (change)="changer($any($event.target).checked)" data-test="preference-relance" />
        <span class="texte">
          {{ c.role === 'pro' ? "J'accepte d'être relancé sur WhatsApp avant d'accepter une demande" : "J'accepte qu'un professionnel me relance sur WhatsApp avant d'avoir accepté ma demande" }}
          <span class="aide">Votre numéro sera visible.</span>
        </span>
      </label>
    }
  `,
  styles: `.texte { display: grid; gap: 2px; }`,
})
export class PreferenceRelance {
  private readonly comptes = inject(Comptes);
  private readonly messagerie = inject(Messagerie);
  private readonly retours = inject(Retours);
  protected readonly moi = this.comptes.courant;
  protected readonly active = computed(() => this.messagerie.relanceAutorisee(this.moi()?.id ?? ''));

  protected changer(valeur: boolean): void {
    const c = this.moi();
    if (!c) return;
    this.messagerie.definirRelance(c.id, valeur);
    this.retours.afficher(valeur ? 'Relance WhatsApp autorisée avant acceptation : votre numéro sera visible.' : 'Relance WhatsApp avant acceptation désactivée.');
  }
}
