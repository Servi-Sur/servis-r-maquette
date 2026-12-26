import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Horloge } from '../../socle/horloge.service';
import { Avatar } from '../../socle/ui/avatar.component';
import { Icone } from '../../socle/ui/icone.component';
import { TelephonePipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { formatTelephone } from '../../socle/referentiel/telephone';
import { Crm } from '../services/crm.service';

/** FP10 : fichier clients du professionnel connecté uniquement (R7). */
@Component({
  selector: 'app-clients',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Avatar, Icone, TelephonePipe],
  template: `
    <div class="pile">
      <div class="titre-page">
        <h1>Fichier clients</h1>
        <div class="rangee">
          <button type="button" class="btn btn-neutre" (click)="exporter()"><app-icone nom="telecharger" />Exporter (CSV)</button>
          <a class="btn btn-primaire" routerLink="/espace-pro/clients/nouveau"><app-icone nom="plus" />Ajouter un client</a>
        </div>
      </div>
      <div class="filtres">
        <div class="champ">
          <label for="q">Rechercher</label>
          <input id="q" type="search" placeholder="Nom, téléphone ou commune" [ngModel]="q()" (ngModelChange)="q.set($event)" />
        </div>
        <div class="champ">
          <label for="origine">Origine</label>
          <select id="origine" [ngModel]="origine()" (ngModelChange)="origine.set($event)">
            <option value="">Toutes</option><option value="marketplace">Marketplace</option><option value="manuel">Ajout manuel</option>
          </select>
        </div>
      </div>
      <p class="discret petit" aria-live="polite">{{ liste().length }} client{{ liste().length > 1 ? 's' : '' }} sur {{ crm.fiches().length }}</p>
      @if (liste().length === 0) {
        <p class="vide">{{ crm.fiches().length ? 'Aucun client ne correspond.' : 'Votre fichier est vide. Les demandes acceptées y créent vos clients automatiquement.' }}</p>
      } @else {
        <ul class="liste-nue pile-petite" data-test="liste-clients">
          @for (f of liste(); track f.id) {
            <li>
              <a class="carte carte-lien client" [routerLink]="['/espace-pro/clients', f.id]">
                <app-avatar [nom]="f.nom" [taille]="40" />
                <span class="pile-petite">
                  <span class="gras">{{ f.nom }}</span>
                  <span class="petit discret">{{ f.telephone | telephone }} · {{ f.commune }}</span>
                </span>
                <span class="pastille" [class.ton-vert]="f.origine === 'marketplace'" [class.ton-gris]="f.origine === 'manuel'">
                  <app-icone [nom]="f.origine === 'marketplace' ? 'recherche' : 'crayon'" [taille]="14" />{{ f.origine === 'marketplace' ? 'Marketplace' : 'Ajout manuel' }}
                </span>
              </a>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `.filtres { display: grid; grid-template-columns: 2fr 1fr; gap: 8px; }
    .client { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; }
    @media (max-width: 480px) { .client { grid-template-columns: auto 1fr; } .client .pastille { grid-column: 2; justify-self: start; } }`,
})
export class ClientsPage {
  protected readonly crm = inject(Crm);
  private readonly retours = inject(Retours);
  private readonly horloge = inject(Horloge);
  protected readonly q = signal('');
  protected readonly origine = signal('');
  protected readonly liste = computed(() => {
    const q = this.q().trim().toLowerCase().replace(/\s/g, '');
    return this.crm.fiches().filter((f) => {
      if (this.origine() && f.origine !== this.origine()) return false;
      if (!q) return true;
      return [f.nom, f.telephone, f.commune].some((v) => v.toLowerCase().replace(/\s/g, '').includes(q));
    });
  });

  protected exporter(): void {
    const lignes = [['Nom', 'Téléphone', 'Commune', 'Origine', 'Client depuis']];
    for (const f of this.crm.fiches()) lignes.push([f.nom, formatTelephone(f.telephone), f.commune, f.origine === 'marketplace' ? 'Marketplace' : 'Ajout manuel', f.creeLe.slice(0, 10)]);
    const csv = '\ufeff' + lignes.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(';')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `servisur-clients-${this.horloge.maintenant().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.retours.afficher('Fichier clients exporté.');
  }
}
