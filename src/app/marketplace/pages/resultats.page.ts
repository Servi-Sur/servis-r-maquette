import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Horloge } from '../../socle/horloge.service';
import { COMMUNES, Commune, estCommune } from '../../socle/referentiel/communes';
import { Avatar } from '../../socle/ui/avatar.component';
import { Icone } from '../../socle/ui/icone.component';
import { MarqueurPlan, PlanKinshasa } from '../../socle/ui/plan-kinshasa.component';
import { formatAnciennete } from '../../socle/temps';
import { libelleMetier, Metier, METIERS } from '../modeles';
import { LIBELLES_PROXIMITE } from '../regles/recherche';
import { Profils } from '../services/profils.service';
import { BadgeVerification, ReputationComponent } from '../ui/reperes.component';

/** Résultats triés par proximité, avec badge, note et compteurs visibles (FP1, FP3). */
@Component({
  selector: 'app-resultats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Avatar, Icone, BadgeVerification, ReputationComponent, PlanKinshasa],
  template: `
    <div class="conteneur pile">
      <form class="filtres" (ngSubmit)="appliquer()" role="search" aria-label="Modifier la recherche">
        <div class="champ">
          <label for="f-metier">Métier</label>
          <select id="f-metier" name="metier" [ngModel]="metier() ?? ''" (ngModelChange)="changer('metier', $event)">
            <option value="">Tous les métiers</option>
            @for (m of metiers; track m.code) { <option [value]="m.code">{{ m.libelle }}</option> }
          </select>
        </div>
        <div class="champ">
          <label for="f-commune">Commune</label>
          <select id="f-commune" name="commune" [ngModel]="communeValide() ?? ''" (ngModelChange)="changer('commune', $event)">
            <option value="">Toutes les communes</option>
            @for (c of communes; track c) { <option [value]="c">{{ c }}</option> }
          </select>
        </div>
      </form>

      <h1 class="titre-resultats" aria-live="polite">
        {{ resultats().length }} professionnel{{ resultats().length > 1 ? 's' : '' }}
        <span class="discret">{{ metier() ? libelleMetier(metier()!) : 'tous métiers' }}{{ communeValide() ? ', autour de ' + communeValide() : '' }}</span>
      </h1>

      <div class="bascule" role="group" aria-label="Affichage des résultats">
        <button type="button" class="btn btn-neutre" [attr.aria-pressed]="!surPlan()" (click)="changer('affichage', '')"><app-icone nom="liste" />Liste</button>
        <button type="button" class="btn btn-neutre" [attr.aria-pressed]="surPlan()" (click)="changer('affichage', 'plan')" data-test="afficher-plan"><app-icone nom="carte" />Plan (simulé)</button>
      </div>

      @if (resultats().length === 0) {
        <div class="vide">
          <p>Aucun professionnel ne correspond. Essayez un autre métier ou toutes les communes.</p>
          <a class="btn" routerLink="/">Nouvelle recherche</a>
        </div>
      } @else if (surPlan()) {
        <app-plan-kinshasa [centre]="communeValide()" [marqueurs]="marqueurs()" titre="Professionnels sur le plan schématique de Kinshasa" />
        <p class="aide">Touchez un point pour ouvrir la fiche. Le tri reste celui de la liste : même commune, communes voisines, puis les autres.</p>
      } @else {
        <ol class="liste-nue pile-petite" data-test="resultats">
          @for (r of resultats(); track r.compteId) {
            <li>
              <article class="carte resultat" [attr.aria-labelledby]="'nom-' + r.compteId">
                <app-avatar [nom]="r.vue.compte.nom" [taille]="52" />
                <div class="corps">
                  <div class="rangee-espacee">
                    <h2 [id]="'nom-' + r.compteId" class="nom"><a [routerLink]="['/professionnels', r.compteId]">{{ r.vue.compte.nom }}</a></h2>
                    <app-badge-verification [verifie]="r.verifie" />
                  </div>
                  <p class="petit" style="margin:0">{{ metiersTexte(r.metiers) }} · {{ r.commune }}
                    <span class="pastille ton-gris prox"><app-icone nom="carte" [taille]="14" />{{ libellesProximite[r.proximite] }}</span>
                  </p>
                  <app-reputation [r]="r.vue.reputation" />
                  <p class="petit discret" style="margin:0">{{ anciennete(r.vue.compte.creeLe) }}</p>
                </div>
                <a class="btn voir" [routerLink]="['/professionnels', r.compteId]" [attr.aria-label]="'Voir la fiche de ' + r.vue.compte.nom">Voir la fiche</a>
              </article>
            </li>
          }
        </ol>
      }
      <p class="aide">Tri par proximité à partir de la commune seulement : il fonctionne sans GPS ni carte, avec peu de données.</p>
    </div>
  `,
  styles: `
    .filtres { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .titre-resultats .discret { font-weight: 400; }
    .bascule { display: flex; gap: 8px; }
    .bascule [aria-pressed='true'] { background: var(--vert); color: #fff; border-color: var(--vert); }
    .resultat { display: grid; grid-template-columns: auto 1fr; gap: 12px; align-items: start; }
    .corps { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .nom { font-size: 1rem; margin: 0; }
    .prox { margin-left: 4px; font-weight: 400; }
    .voir { grid-column: 1 / -1; }
    @media (min-width: 720px) { .resultat { grid-template-columns: auto 1fr auto; align-items: center; } .voir { grid-column: auto; } }
  `,
})
export class ResultatsPage {
  private readonly profils = inject(Profils);
  private readonly router = inject(Router);
  private readonly horloge = inject(Horloge);
  readonly metierParam = input<string | undefined>(undefined, { alias: 'metier' });
  readonly communeParam = input<string | undefined>(undefined, { alias: 'commune' });
  readonly affichageParam = input<string | undefined>(undefined, { alias: 'affichage' });
  protected readonly surPlan = computed(() => this.affichageParam() === 'plan');
  protected readonly metiers = METIERS;
  protected readonly communes = COMMUNES;
  protected readonly libellesProximite = LIBELLES_PROXIMITE;
  protected readonly libelleMetier = libelleMetier;

  protected readonly metier = computed<Metier | null>(() => {
    const m = this.metierParam();
    return METIERS.some((x) => x.code === m) ? (m as Metier) : null;
  });
  protected readonly communeValide = computed<Commune | null>(() => {
    const c = this.communeParam();
    return c && estCommune(c) ? c : null;
  });
  protected readonly resultats = computed(() => this.profils.rechercher(this.metier(), this.communeValide()));
  protected readonly marqueurs = computed<MarqueurPlan[]>(() =>
    this.resultats().map((r) => ({ id: r.compteId, commune: r.commune, libelle: r.vue.compte.nom, verifie: r.verifie, lien: `/professionnels/${r.compteId}` })),
  );

  protected metiersTexte(m: readonly Metier[]): string {
    return m.map(libelleMetier).join(', ');
  }
  protected anciennete(depuis: string): string {
    const t = formatAnciennete(depuis, this.horloge.maintenant());
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  protected changer(cle: 'metier' | 'commune' | 'affichage', valeur: string): void {
    this.router.navigate([], { queryParams: { [cle]: valeur || null }, queryParamsHandling: 'merge' });
  }
  protected appliquer(): void {}
}
