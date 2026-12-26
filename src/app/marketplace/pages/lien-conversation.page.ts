import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Messagerie } from '../services/messagerie.service';

/**
 * Lien envoyé par la relance WhatsApp (R21) : il demande de se connecter, puis ouvre la conversation
 * du bon côté. Une personne étrangère à la conversation voit « Accès refusé ».
 */
@Component({
  selector: 'app-lien-conversation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse],
  template: `
    <div class="conteneur conteneur-etroit pile">
      @if (!comptes.courant()) {
        <section class="carte pile-petite centre" data-test="lien-connexion">
          <img src="images/icone.svg" alt="" width="56" height="56" style="margin:0 auto" />
          <h1>Conversation privée</h1>
          <p>Connectez-vous pour lire cette conversation. Seuls le client et le professionnel concernés y ont accès.</p>
          <a class="btn btn-primaire" routerLink="/compte/connexion" [queryParams]="{ retour: '/conversation/' + id() }">Se connecter</a>
        </section>
      } @else if (refuse()) {
        <app-acces-refuse message="Cette conversation ne vous concerne pas : seuls le client et le professionnel concernés peuvent la lire." [retour]="'/'" />
      }
    </div>
  `,
})
export class LienConversationPage {
  protected readonly comptes = inject(Comptes);
  private readonly messagerie = inject(Messagerie);
  private readonly router = inject(Router);
  readonly id = input.required<string>();

  private readonly destination = computed(() => {
    const moi = this.comptes.courant();
    if (!moi) return null;
    if (moi.role === 'admin') return this.messagerie.pourAdmin(this.id()) ? `/admin/conversations/${this.id()}` : null;
    const couple = this.messagerie.coupleDe(this.id());
    const cote = couple ? this.messagerie.coteDe(couple, moi.id) : null;
    if (!cote) return null;
    return cote === 'pro' ? `/espace-pro/messages/${this.id()}` : `/messages/${this.id()}`;
  });
  protected readonly refuse = computed(() => !!this.comptes.courant() && !this.destination());

  constructor() {
    effect(() => {
      const d = this.destination();
      if (d) untracked(() => void this.router.navigateByUrl(d, { replaceUrl: true }));
    });
  }
}
