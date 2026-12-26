import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe, MontantPipe, TelephonePipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { totalLignes } from '../regles/documents';
import { Crm } from '../services/crm.service';
import { StatutDevisComponent } from '../ui/statuts.component';

/** Détail d'un devis : envoi, réponse (par le client ou déclarée), transformation en facture (R10). */
@Component({
  selector: 'app-devis-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse, Icone, DateFrPipe, MontantPipe, TelephonePipe, StatutDevisComponent],
  template: `
    @switch (acces().statut) {
      @case ('refuse') { <app-acces-refuse message="Ce devis appartient à un autre professionnel." retour="/espace-pro/devis" /> }
      @case ('introuvable') { <p class="vide">Devis introuvable.</p> }
      @default {
        @if (d(); as d) {
          <div class="pile">
            <p class="fil"><a routerLink="/espace-pro/devis">Devis et factures</a></p>
            <div class="titre-page"><h1>Devis {{ d.numero }}</h1><app-statut-devis [devis]="d" /></div>
            <section class="carte pile-petite">
              <dl class="details">
                <dt>Client</dt><dd><a [routerLink]="['/espace-pro/clients', d.ficheId]">{{ fiche()?.nom ?? 'Client supprimé' }}</a> {{ fiche()?.clientCompteId ? '(a un compte Servisûr)' : '(hors plateforme)' }}</dd>
                @if (fiche()) { <dt>Téléphone</dt><dd>{{ fiche()!.telephone | telephone }}</dd> }
                <dt>Objet</dt><dd>{{ d.objet }}</dd>
                <dt>Créé le</dt><dd>{{ d.creeLe | dateFr }}</dd>
                @if (d.envoyeLe) { <dt>Envoyé le</dt><dd>{{ d.envoyeLe | dateFr }}</dd> }
                @if (d.reponse) { <dt>Réponse</dt><dd>{{ d.statut === 'accepte' ? 'Accepté' : 'Refusé' }} le {{ d.reponse.date | dateFr }} {{ d.reponse.par === 'client' ? 'par le client depuis son espace' : '(déclaré par vous)' }}</dd> }
              </dl>
              <div class="tableau-conteneur">
                <table class="tableau">
                  <thead><tr><th>Désignation</th><th class="droite">Qté</th><th class="droite">Prix unitaire</th><th class="droite">Montant</th></tr></thead>
                  <tbody>
                    @for (l of d.lignes; track $index) {
                      <tr><td>{{ l.libelle }}</td><td class="droite">{{ l.quantite }}</td><td class="droite nombre">{{ l.prixUnitaire | montant: d.devise }}</td><td class="droite nombre">{{ l.quantite * l.prixUnitaire | montant: d.devise }}</td></tr>
                    }
                  </tbody>
                  <tfoot><tr><th colspan="3" class="droite">Total</th><th class="droite nombre">{{ total() | montant: d.devise }}</th></tr></tfoot>
                </table>
              </div>
            </section>

            <section class="rangee" aria-label="Actions">
              @switch (d.statut) {
                @case ('brouillon') {
                  <a class="btn" [routerLink]="['/espace-pro/devis', d.id, 'modifier']"><app-icone nom="crayon" />Modifier</a>
                  <button type="button" class="btn btn-primaire" (click)="envoyer()" data-test="envoyer">Envoyer au client</button>
                }
                @case ('envoye') {
                  @if (fiche()?.clientCompteId) {
                    <p class="encart encart-bleu petit" style="margin:0">En attente : le client accepte ou refuse depuis son espace Servisûr.</p>
                  } @else {
                    <p class="petit" style="margin:0">Client hors plateforme : déclarez sa réponse.</p>
                    <button type="button" class="btn btn-primaire" (click)="declarer(true)">Le client a accepté</button>
                    <button type="button" class="btn btn-danger" (click)="declarer(false)">Le client a refusé</button>
                  }
                }
                @case ('accepte') {
                  @if (d.factureId) {
                    <a class="btn btn-primaire" [routerLink]="['/espace-pro/factures', d.factureId]">Voir la facture</a>
                  } @else {
                    <button type="button" class="btn btn-primaire" (click)="facturer()" data-test="facturer">Transformer en facture</button>
                  }
                }
              }
              @if (d.statut !== 'brouillon') {
                <a class="btn btn-neutre" [routerLink]="['/espace-pro/documents/devis', d.id, 'apercu']"><app-icone nom="imprimer" />Aperçu et PDF</a>
                <a class="btn btn-neutre" [routerLink]="['/espace-pro/partage', 'devis', id()]" data-test="partager-whatsapp"><app-icone nom="partager" />Partager sur WhatsApp</a>
              }
            </section>
          </div>
        }
      }
    }
  `,
})
export class DevisDetailPage {
  private readonly crm = inject(Crm);
  private readonly retours = inject(Retours);
  private readonly router = inject(Router);
  readonly id = input.required<string>();
  protected readonly acces = computed(() => this.crm.unDevis(this.id()));
  protected readonly d = computed(() => (this.acces().statut === 'ok' ? (this.acces() as { valeur: ReturnType<Crm['devis']>[number] }).valeur : null));
  protected readonly fiche = computed(() => this.crm.fiches().find((f) => f.id === this.d()?.ficheId));
  protected readonly total = computed(() => totalLignes(this.d()?.lignes ?? []));

  protected async envoyer(): Promise<void> {
    const avecCompte = !!this.fiche()?.clientCompteId;
    const ok = await this.retours.confirmer({
      titre: 'Envoyer ce devis ?',
      message: avecCompte ? 'Le client le reçoit dans son espace et peut l\'accepter. Le devis ne sera plus modifiable.' : 'Le client n\'a pas de compte : vous allez ensuite le partager sur WhatsApp. Le devis ne sera plus modifiable.',
      confirmer: 'Envoyer',
    });
    if (!ok) return;
    const err = this.crm.envoyerDevis(this.id());
    if (err) {
      this.retours.afficher(err, 'erreur');
      return;
    }
    if (avecCompte) this.retours.afficher('Devis envoyé dans l\'espace du client.');
    else void this.router.navigate(['/espace-pro/partage', 'devis', this.id()]);
  }

  protected async declarer(accepte: boolean): Promise<void> {
    const ok = await this.retours.confirmer({
      titre: accepte ? 'Le client a accepté ce devis ?' : 'Le client a refusé ce devis ?',
      message: 'Cette réponse est définitive.',
      confirmer: accepte ? 'Oui, accepté' : 'Oui, refusé',
      danger: !accepte,
    });
    if (!ok) return;
    const err = this.crm.declarerReponseDevis(this.id(), accepte);
    this.retours.afficher(err ?? (accepte ? 'Devis accepté.' : 'Devis refusé.'), err ? 'erreur' : 'succes');
  }

  protected async facturer(): Promise<void> {
    const ok = await this.retours.confirmer({
      titre: 'Émettre la facture ?',
      message: 'Les lignes, le montant et le client du devis sont repris sans ressaisie. Une facture émise ne se modifie plus.',
      confirmer: 'Émettre la facture',
    });
    if (!ok) return;
    const r = this.crm.facturerDevis(this.id());
    if (!r.ok) {
      this.retours.afficher(r.raison, 'erreur');
      return;
    }
    this.retours.afficher(`Facture ${r.facture.numero} émise.`);
    this.router.navigate(['/espace-pro/factures', r.facture.id]);
  }

}
