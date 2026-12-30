import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { prochainsRdv } from '../crm/regles/planning';
import { Crm } from '../crm/services/crm.service';
import { Prestations } from '../marketplace/services/prestations.service';
import { Profils } from '../marketplace/services/profils.service';
import { BadgeVerification, ReputationComponent } from '../marketplace/ui/reperes.component';
import { Comptes } from '../socle/comptes.service';
import { Devise } from '../socle/evenements';
import { Horloge } from '../socle/horloge.service';
import { moisDe } from '../socle/temps';
import { Icone } from '../socle/ui/icone.component';
import { DateFrPipe, MontantPipe } from '../socle/ui/pipes';

/**
 * Tableau de bord du professionnel. Écran de composition : il lit la marketplace (demandes)
 * et le CRM (rendez-vous, devis, encaissements) sans que ces deux domaines se connaissent.
 */
@Component({
  selector: 'app-tableau-de-bord',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icone, DateFrPipe, MontantPipe, BadgeVerification, ReputationComponent],
  template: `
    <div class="pile">
      <div class="titre-page">
        <h1>Bonjour {{ prenom() }}</h1>
        @if (vue(); as v) { <div class="rangee"><app-badge-verification [verifie]="v.verifie" /><app-reputation [r]="v.reputation" /></div> }
      </div>

      @if (vue(); as v) {
        @if (!v.verifie) {
          <p class="encart encart-ocre">Votre fiche apparaît comme « non vérifiée ». <a routerLink="/espace-pro/verification">Voir ce qu'il reste à faire</a></p>
        }
      }

      <div class="grille grille-4">
        <a class="carte carte-lien tuile" routerLink="/espace-pro/demandes" data-test="tuile-demandes">
          <span class="discret petit"><app-icone nom="enveloppe" [taille]="16" /> Demandes en attente</span>
          <span class="chiffre">{{ demandesEnAttente().length }}</span>
        </a>
        <a class="carte carte-lien tuile" routerLink="/espace-pro/planning">
          <span class="discret petit"><app-icone nom="calendrier" [taille]="16" /> Prochains rendez-vous</span>
          <span class="chiffre">{{ rdvs().length }}</span>
        </a>
        <a class="carte carte-lien tuile" routerLink="/espace-pro/devis">
          <span class="discret petit"><app-icone nom="document" [taille]="16" /> Devis sans réponse</span>
          <span class="chiffre">{{ devisSansReponse() }}</span>
        </a>
        <a class="carte carte-lien tuile" routerLink="/espace-pro/revenus">
          <span class="discret petit"><app-icone nom="argent" [taille]="16" /> Encaissé ce mois-ci</span>
          <span class="montants">@for (d of devises; track d) { <span class="montant nombre">{{ encaisseMois()[d] | montant: d }}</span> }</span>
        </a>
      </div>

      <div class="grille grille-2 en-haut">
        <section class="carte" aria-labelledby="t-dem">
          <div class="rangee-espacee"><h2 id="t-dem">Demandes à traiter</h2><a routerLink="/espace-pro/demandes" class="petit">Toutes les demandes</a></div>
          @if (demandesEnAttente().length === 0) { <p class="discret">Aucune demande en attente.</p> }
          <ul class="liste-nue liste-lignes">
            @for (p of demandesEnAttente(); track p.id) {
              <li><a [routerLink]="['/espace-pro/demandes', p.id]" class="gras">{{ comptes.nom(p.clientCompteId) }}</a><br />
                <span class="petit">{{ p.besoin }} · souhaitée le {{ p.datePrevue | dateFr: 'dateHeure' }}</span></li>
            }
          </ul>
        </section>
        <section class="carte" aria-labelledby="t-rdv">
          <div class="rangee-espacee"><h2 id="t-rdv">Prochains rendez-vous</h2><a routerLink="/espace-pro/planning" class="petit">Planning</a></div>
          @if (rdvs().length === 0) { <p class="discret">Aucun rendez-vous prévu.</p> }
          <ul class="liste-nue liste-lignes">
            @for (r of rdvs(); track r.id) {
              <li><span class="gras">{{ r.date | dateFr: 'jour' }}, {{ r.date | dateFr: 'heure' }}</span><br />
                <span class="petit"><a [routerLink]="['/espace-pro/clients', r.ficheId]">{{ crm.nomFiche(r.ficheId) }}</a> · {{ r.objet }}</span></li>
            }
          </ul>
        </section>
      </div>
    </div>
  `,
  styles: `.tuile { display: flex; flex-direction: column; gap: 4px; }
    .chiffre { font-size: 1.375rem; font-weight: 600; color: var(--vert); line-height: 1.1; }
    .montants { display: flex; flex-wrap: wrap; gap: 0 12px; }
    .montant { font-size: 1rem; font-weight: 600; color: var(--vert); line-height: 1.5; }`,
})
export class TableauDeBordPage {
  protected readonly comptes = inject(Comptes);
  protected readonly crm = inject(Crm);
  private readonly prestations = inject(Prestations);
  private readonly profils = inject(Profils);
  private readonly horloge = inject(Horloge);
  protected readonly devises: Devise[] = ['CDF', 'USD'];

  protected readonly prenom = computed(() => this.comptes.courant()?.nom.split(' ')[0] ?? '');
  protected readonly vue = computed(() => this.profils.vue(this.comptes.courant()?.id ?? ''));
  protected readonly demandesEnAttente = computed(() => this.prestations.duPro(this.comptes.courant()?.id ?? '').filter((p) => p.statut === 'envoyee'));
  protected readonly rdvs = computed(() => prochainsRdv(this.crm.rendezVous(), this.horloge.maintenant(), 5));
  protected readonly devisSansReponse = computed(() => this.crm.devis().filter((d) => d.statut === 'envoye').length);
  protected readonly encaisseMois = computed(() => {
    const mois = moisDe(this.horloge.maintenant());
    const res: Record<Devise, number> = { CDF: 0, USD: 0 };
    for (const f of this.crm.factures()) if (f.encaisseLe && moisDe(f.encaisseLe) === mois) res[f.devise] += f.total;
    return res;
  });
}
