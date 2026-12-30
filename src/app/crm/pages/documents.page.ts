import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe, MontantPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { totalLignes } from '../regles/documents';
import { Crm } from '../services/crm.service';
import { StatutDevisComponent } from '../ui/statuts.component';

/** FP8 : devis et factures du professionnel, avec l'immatriculation facultative (R14). */
@Component({
  selector: 'app-documents',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icone, DateFrPipe, MontantPipe, StatutDevisComponent],
  template: `
    <div class="pile">
      <div class="titre-page">
        <h1>Devis et factures</h1>
        <a class="btn btn-primaire" routerLink="/espace-pro/devis/nouveau"><app-icone nom="plus" />Nouveau devis</a>
      </div>
      <div class="onglets" role="tablist">
        <button type="button" role="tab" [attr.aria-selected]="onglet() === 'devis'" (click)="choisir('devis')">Devis ({{ crm.devis().length }})</button>
        <button type="button" role="tab" [attr.aria-selected]="onglet() === 'factures'" (click)="choisir('factures')">Factures ({{ crm.factures().length }})</button>
      </div>

      @if (onglet() === 'devis') {
        <div class="filtres rangee" role="group" aria-label="Filtrer par statut">
          @for (f of filtres; track f.code) {
            <button type="button" class="btn btn-neutre" [attr.aria-pressed]="filtre() === f.code" (click)="filtre.set(f.code)">{{ f.libelle }}</button>
          }
        </div>
        <div class="champ filtre-liste">
          <label for="filtre-statut">Statut</label>
          <select id="filtre-statut" (change)="filtre.set($any($event.target).value)">
            @for (f of filtres; track f.code) { <option [value]="f.code" [selected]="filtre() === f.code">{{ f.libelle }}</option> }
          </select>
        </div>
        @if (devis().length === 0) { <p class="vide">Aucun devis.</p> } @else {
        <div class="tableau-conteneur">
          <table class="tableau" role="table">
            <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Numéro</th><th role="columnheader" scope="col">Client</th><th role="columnheader" scope="col">Objet</th><th role="columnheader" scope="col" class="droite">Total</th><th role="columnheader" scope="col">Statut</th></tr></thead>
            <tbody role="rowgroup">
              @for (d of devis(); track d.id) {
                <tr role="row">
                  <td role="cell" data-nom="Numéro"><a [routerLink]="['/espace-pro/devis', d.id]">{{ d.numero }}</a>@if ((d.version ?? 1) > 1) { <span class="petit"> v{{ d.version }}</span> }<br /><span class="petit discret">{{ d.creeLe | dateFr: 'court' }}</span></td>
                  <td role="cell" data-nom="Client">{{ crm.nomFiche(d.ficheId) }}</td>
                  <td role="cell" data-nom="Objet">{{ d.objet }}</td>
                  <td role="cell" data-nom="Total" class="droite nombre">{{ total(d.lignes) | montant: d.devise }}</td>
                  <td role="cell" data-nom="Statut"><app-statut-devis [devis]="d" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        }
      } @else {
        @if (crm.factures().length === 0) { <p class="vide">Aucune facture. Une facture naît d'un devis accepté.</p> } @else {
        <div class="tableau-conteneur">
          <table class="tableau" role="table">
            <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Numéro</th><th role="columnheader" scope="col">Client</th><th role="columnheader" scope="col">Émise le</th><th role="columnheader" scope="col" class="droite">Montant</th><th role="columnheader" scope="col">Encaissement</th></tr></thead>
            <tbody role="rowgroup">
              @for (f of crm.factures(); track f.id) {
                <tr role="row">
                  <td role="cell" data-nom="Numéro"><a [routerLink]="['/espace-pro/factures', f.id]">{{ f.numero }}</a></td>
                  <td role="cell" data-nom="Client">{{ f.client.nom }}</td>
                  <td role="cell" data-nom="Émise le">{{ f.emiseLe | dateFr: 'court' }}</td>
                  <td role="cell" data-nom="Montant" class="droite nombre">{{ f.total | montant: f.devise }}</td>
                  <td role="cell" data-nom="Encaissement"><span class="pastille" [class.ton-vert]="f.encaisseLe" [class.ton-ocre]="!f.encaisseLe"><app-icone [nom]="f.encaisseLe ? 'check' : 'sablier'" [taille]="14" />{{ f.encaisseLe ? 'Encaissée le ' + (f.encaisseLe | dateFr: 'court') : 'À encaisser' }}</span></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        }
      }

      <details class="carte">
        <summary class="gras">Mentions sur mes documents</summary>
        <form class="pile-petite" style="margin-top:8px" (ngSubmit)="enregistrerImmat()">
          <div class="champ">
            <label for="immat">Numéro d'immatriculation (facultatif)</label>
            <span class="aide">RCCM ou numéro d'entreprenant. La plupart des indépendants n'en ont pas : vos devis et factures restent valables sans.</span>
            <input id="immat" name="immat" type="text" [(ngModel)]="immat" />
          </div>
          <button type="submit" class="btn">Enregistrer</button>
        </form>
      </details>
    </div>
  `,
  styles: `
    /* Sur téléphone, une liste remplace les boutons, qui prenaient trois lignes. */
    .filtre-liste { display: none; }
    @media (max-width: 719px) { .filtres { display: none; } .filtre-liste { display: flex; } }
  `,
})
export class DocumentsPage {
  protected readonly crm = inject(Crm);
  private readonly retours = inject(Retours);
  private readonly router = inject(Router);
  readonly ongletParam = input<string | undefined>(undefined, { alias: 'onglet' });
  protected readonly onglet = computed(() => (this.ongletParam() === 'factures' ? 'factures' : 'devis'));
  protected readonly filtre = signal<string>('');
  protected readonly filtres = [
    { code: '', libelle: 'Tous' },
    { code: 'brouillon', libelle: 'Brouillons' },
    { code: 'envoye', libelle: 'Sans réponse' },
    { code: 'accepte', libelle: 'Acceptés' },
    { code: 'refuse', libelle: 'Refusés' },
    { code: 'modification_demandee', libelle: 'Modification demandée' },
  ];
  protected readonly devis = computed(() => this.crm.devis().filter((d) => !this.filtre() || d.statut === this.filtre()));
  protected readonly total = totalLignes;
  protected immat = this.crm.parametres().immatriculation ?? '';

  protected choisir(o: 'devis' | 'factures'): void {
    this.router.navigate([], { queryParams: { onglet: o === 'factures' ? 'factures' : null } });
  }

  protected enregistrerImmat(): void {
    this.crm.modifierImmatriculation(this.immat);
    this.retours.afficher(this.immat.trim() ? 'Immatriculation enregistrée : elle figurera sur vos prochaines factures.' : 'Aucune immatriculation : vos documents restent valables.');
  }
}
