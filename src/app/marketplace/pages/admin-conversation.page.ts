import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Messagerie } from '../services/messagerie.service';
import { Fil } from '../ui/fil.component';

/** R20 : l'administrateur ne lit une conversation que si elle est signalée, en lecture seule. */
@Component({
  selector: 'app-admin-conversation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse, Fil],
  template: `
    @if (conversation(); as c) {
      <div class="pile">
        <p><a routerLink="/admin/signalements">Signalements</a></p>
        <h1>Conversation signalée</h1>
        <p class="petit discret">Entre {{ comptes.nom(c.clientCompteId) }} (client) et {{ comptes.nom(c.proCompteId) }} (professionnel). Lecture seule : un message ne se modifie pas.</p>
        <section class="carte"><app-fil [conversation]="c" [cote]="null" [nomClient]="comptes.nom(c.clientCompteId)" [nomPro]="comptes.nom(c.proCompteId)" /></section>
      </div>
    } @else {
      <app-acces-refuse message="L'administrateur ne lit une conversation que si elle a été signalée. Celle-ci ne l'est pas." retour="/admin/signalements" />
    }
  `,
})
export class AdminConversationPage {
  protected readonly comptes = inject(Comptes);
  private readonly messagerie = inject(Messagerie);
  readonly id = input.required<string>();
  protected readonly conversation = computed(() => this.messagerie.pourAdmin(this.id()));
}
