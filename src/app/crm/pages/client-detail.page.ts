import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Avatar } from '../../socle/ui/avatar.component';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe, MontantPipe, TelephonePipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { totalLignes } from '../regles/documents';
import { Crm } from '../services/crm.service';
import { StatutDevisComponent, StatutRdvComponent } from '../ui/statuts.component';

/** Fiche client : coordonnées, origine, historique des rendez-vous, devis et factures (FP10, FP13). */
@Component({
  selector: 'app-client-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse, Avatar, Icone, DateFrPipe, MontantPipe, TelephonePipe, StatutDevisComponent, StatutRdvComponent],
  template: `
    @switch (acces().statut) {
      @case ('refuse') { <app-acces-refuse message="Cette fiche client appartient au fichier d'un autre professionnel." retour="/espace-pro/clients" /> }
      @case ('introuvable') { <div class="vide"><p>Cette fiche n'existe pas ou a été supprimée.</p><a class="btn" routerLink="/espace-pro/clients">Fichier clients</a></div> }
      @default {
        @if (fiche(); as f) {
          <div class="pile">
            <p class="fil"><a routerLink="/espace-pro/clients">Fichier clients</a></p>
            @if (creeeAutomatiquement()) {
              <div class="encart surligne" role="status" data-test="fiche-auto">
                <p class="gras" style="margin:0"><app-icone nom="check" [taille]="18" /> Fiche {{ integration()!.issue === 'creee' ? 'créée' : 'complétée' }} automatiquement depuis la demande acceptée</p>
                <p class="petit" style="margin:0">Aucune ressaisie : nom, téléphone, commune et rendez-vous viennent de la marketplace, par l'événement « Demande acceptée ».</p>
              </div>
            }
            <section class="carte entete">
              <app-avatar [nom]="f.nom" [taille]="56" />
              <div class="pile-petite">
                <h1 style="margin:0">{{ f.nom }}</h1>
                <p style="margin:0">{{ f.telephone | telephone }} · {{ f.commune }}</p>
                <p class="petit discret" style="margin:0">
                  {{ f.origine === 'marketplace' ? 'Venu par la marketplace' : 'Ajouté à la main (accord attesté le ' + (f.accordAtteste?.date | dateFr) + ')' }} · client depuis le {{ f.creeLe | dateFr }}
                </p>
              </div>
              <div class="rangee actions">
                <a class="btn btn-primaire" routerLink="/espace-pro/devis/nouveau" [queryParams]="{ client: f.id }"><app-icone nom="document" />Nouveau devis</a>
                <a class="btn" routerLink="/espace-pro/planning" [queryParams]="{ client: f.id }"><app-icone nom="calendrier" />Rendez-vous</a>
              </div>
            </section>

            <section class="carte" aria-labelledby="t-rdv">
              <h2 id="t-rdv">Prestations et rendez-vous ({{ rdvs().length }})</h2>
              @if (rdvs().length === 0) { <p class="discret">Aucun rendez-vous.</p> }
              <ul class="liste-nue liste-lignes">
                @for (r of rdvs(); track r.id) {
                  <li class="ligne" [class.surligne]="r.id === integration()?.rendezVous?.id && creeeAutomatiquement()">
                    <span><span class="gras">{{ r.date | dateFr: 'dateHeure' }}</span><br /><span class="petit">{{ r.objet }} · {{ r.lieu }}</span>
                      @if (r.demandeId) { <span class="petit discret"> · depuis une demande</span> }</span>
                    <app-statut-rdv [statut]="r.statut" />
                  </li>
                }
              </ul>
            </section>

            <div class="grille grille-2">
              <section class="carte" aria-labelledby="t-devis">
                <h2 id="t-devis">Devis ({{ devis().length }})</h2>
                @if (devis().length === 0) { <p class="discret">Aucun devis.</p> }
                <ul class="liste-nue liste-lignes">
                  @for (d of devis(); track d.id) {
                    <li class="ligne"><a [routerLink]="['/espace-pro/devis', d.id]">{{ d.numero }}{{ (d.version ?? 1) > 1 ? ' v' + d.version : '' }}</a><span class="nombre">{{ total(d.lignes) | montant: d.devise }}</span><app-statut-devis [devis]="d" /></li>
                  }
                </ul>
              </section>
              <section class="carte" aria-labelledby="t-fact">
                <h2 id="t-fact">Factures ({{ factures().length }})</h2>
                @if (factures().length === 0) { <p class="discret">Aucune facture.</p> }
                <ul class="liste-nue liste-lignes">
                  @for (x of factures(); track x.id) {
                    <li class="ligne"><a [routerLink]="['/espace-pro/factures', x.id]">{{ x.numero }}</a><span class="nombre">{{ x.total | montant: x.devise }}</span>
                      <span class="pastille" [class.ton-vert]="x.encaisseLe" [class.ton-ocre]="!x.encaisseLe">{{ x.encaisseLe ? 'Encaissée' : 'À encaisser' }}</span></li>
                  }
                </ul>
              </section>
            </div>

            <section class="carte rangee-espacee">
              <p class="petit" style="margin:0">Le client demande la suppression de ses données ? Les factures déjà émises sont conservées.</p>
              <button type="button" class="btn btn-danger" (click)="supprimer()"><app-icone nom="poubelle" />Supprimer la fiche</button>
            </section>
          </div>
        }
      }
    }
  `,
  styles: `.entete { display: grid; grid-template-columns: auto 1fr; gap: 12px; align-items: center; }
    .entete .actions { grid-column: 1 / -1; }
    @media (min-width: 900px) { .entete { grid-template-columns: auto 1fr auto; } .entete .actions { grid-column: auto; } }
    .ligne { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; align-items: center; }`,
})
export class ClientDetailPage {
  private readonly crm = inject(Crm);
  private readonly router = inject(Router);
  private readonly retours = inject(Retours);
  readonly id = input.required<string>();

  protected readonly acces = computed(() => this.crm.fiche(this.id()));
  protected readonly fiche = computed(() => {
    const a = this.acces();
    return a.statut === 'ok' ? a.valeur : null;
  });
  protected readonly integration = this.crm.derniereIntegration;
  protected readonly creeeAutomatiquement = computed(() => this.integration()?.fiche.id === this.id());
  protected readonly rdvs = computed(() => this.crm.rendezVous().filter((r) => r.ficheId === this.id()).sort((a, b) => b.date.localeCompare(a.date)));
  protected readonly devis = computed(() => this.crm.devis().filter((d) => d.ficheId === this.id()));
  protected readonly factures = computed(() => this.crm.factures().filter((f) => f.ficheId === this.id()));
  protected readonly total = totalLignes;

  protected async supprimer(): Promise<void> {
    const ok = await this.retours.confirmer({
      titre: `Supprimer la fiche de ${this.fiche()?.nom} ?`,
      message: 'Ses coordonnées et ses rendez-vous à venir sont effacés. Cette action est définitive.',
      confirmer: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    const err = this.crm.supprimerFiche(this.id());
    this.retours.afficher(err ?? 'Fiche supprimée.', err ? 'erreur' : 'succes');
    if (!err) this.router.navigateByUrl('/espace-pro/clients');
  }
}
