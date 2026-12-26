import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { DateFrPipe, TelephonePipe } from '../../socle/ui/pipes';
import { Moderation } from '../services/moderation.service';
import { Illustration } from '../ui/illustration.component';

/** FA11 : alertes sur les doublons (même numéro, mêmes photos). */
@Component({
  selector: 'app-admin-doublons',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DateFrPipe, TelephonePipe, Illustration],
  template: `
    <div class="pile">
      <h1>Doublons</h1>
      <section class="pile-petite" aria-labelledby="t-photos">
        <h2 id="t-photos">Mêmes photos sur plusieurs profils</h2>
        @if (moderation.alertesPhotos().length === 0) {
          <p class="vide">Aucune photo en double.</p>
        } @else {
          <ul class="liste-nue grille grille-2">
            @for (a of moderation.alertesPhotos(); track a.photo) {
              <li class="carte alerte">
                <app-illustration [photo]="a.photo" />
                <div class="pile-petite">
                  <span class="pastille ton-rouge">Photo identique</span>
                  <ul class="petit">
                    @for (id of a.profils; track id) { <li><a [routerLink]="['/professionnels', id]">{{ comptes.nom(id) }}</a></li> }
                  </ul>
                </div>
              </li>
            }
          </ul>
        }
      </section>
      <section class="pile-petite" aria-labelledby="t-tel">
        <h2 id="t-tel">Inscriptions refusées : numéro déjà utilisé</h2>
        <p class="aide">Un numéro ne peut avoir qu'un seul compte (R1). Chaque tentative est gardée ici.</p>
        @if (moderation.tentativesDoublon().length === 0) {
          <p class="vide">Aucune tentative.</p>
        } @else {
          <table class="tableau">
            <thead><tr><th>Date</th><th>Nom saisi</th><th>Numéro</th><th>Compte existant</th></tr></thead>
            <tbody>
              @for (t of moderation.tentativesDoublon(); track t.id) {
                <tr><td>{{ t.date | dateFr: 'dateHeure' }}</td><td>{{ t.nom }}</td><td class="nombre">{{ t.telephone | telephone }}</td><td>{{ comptes.nom(t.compteExistantId) }}</td></tr>
              }
            </tbody>
          </table>
        }
      </section>
    </div>
  `,
  styles: `.alerte { display: grid; grid-template-columns: 120px 1fr; gap: 12px; align-items: start; }`,
})
export class AdminDoublonsPage {
  protected readonly moderation = inject(Moderation);
  protected readonly comptes = inject(Comptes);
}
