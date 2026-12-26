import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Communication } from '../communication.service';
import { Comptes } from '../comptes.service';
import { Icone } from '../ui/icone.component';
import { DateFrPipe } from '../ui/pipes';

@Component({
  selector: 'app-notifications',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DateFrPipe, Icone],
  template: `
    <div class="conteneur conteneur-etroit pile">
      <div class="titre-page">
        <h1>Notifications</h1>
        @if (nonLues() > 0) {
          <button type="button" class="btn btn-neutre" (click)="toutLire()">Tout marquer comme lu</button>
        }
      </div>
      @if (liste().length === 0) {
        <p class="vide">Aucune notification pour le moment.</p>
      } @else {
        <ul class="liste-nue liste-lignes">
          @for (n of liste(); track n.id) {
            <li class="notif">
              <span class="pastille" [class.ton-ocre]="!n.lue" [class.ton-gris]="n.lue">
                <app-icone [nom]="n.lue ? 'check' : 'cloche'" [taille]="14" />{{ n.lue ? 'Lue' : 'Nouvelle' }}
              </span>
              <div>
                <p class="petit discret" style="margin:0">{{ n.date | dateFr: 'dateHeure' }}</p>
                @if (n.lien) { <a [routerLink]="n.lien">{{ n.texte }}</a> } @else { <span>{{ n.texte }}</span> }
              </div>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `.notif { display: flex; gap: 12px; align-items: flex-start; } .notif .pastille { margin-top: 4px; }`,
})
export class NotificationsPage {
  private readonly com = inject(Communication);
  private readonly comptes = inject(Comptes);
  protected readonly liste = computed(() => {
    const id = this.comptes.courant()?.id;
    return id ? this.com.notificationsDe(id)() : [];
  });
  protected readonly nonLues = computed(() => this.liste().filter((n) => !n.lue).length);

  protected toutLire(): void {
    const id = this.comptes.courant()?.id;
    if (id) this.com.marquerLues(id);
  }
}
