import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { COMMUNES } from '../../socle/referentiel/communes';
import { Icone } from '../../socle/ui/icone.component';
import { Metier, METIERS } from '../modeles';

/** Accueil et recherche (FP1) : métier + commune, résultat en 3 actions au plus. */
@Component({
  selector: 'app-accueil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Icone],
  template: `
    <section class="bandeau">
      <div class="conteneur">
        <h1>Trouvez un professionnel vérifié près de chez vous</h1>
        <p>Électricien, plombier, mécanicien et d'autres métiers, dans les 24 communes de Kinshasa.</p>
        <form class="recherche carte" (ngSubmit)="chercher()" role="search" aria-label="Rechercher un professionnel">
          <div class="champ">
            <label for="metier">Métier</label>
            <select id="metier" name="metier" [(ngModel)]="metier">
              <option value="">Tous les métiers</option>
              @for (m of metiers; track m.code) { <option [value]="m.code">{{ m.libelle }}</option> }
            </select>
          </div>
          <div class="champ">
            <label for="commune">Commune</label>
            <select id="commune" name="commune" [(ngModel)]="commune">
              <option value="">Toutes les communes</option>
              @for (c of communes; track c) { <option [value]="c">{{ c }}</option> }
            </select>
          </div>
          <button type="submit" class="btn btn-primaire"><app-icone nom="recherche" />Rechercher</button>
        </form>
      </div>
    </section>

    <div class="conteneur pile">
      <section aria-labelledby="t-metiers">
        <h2 id="t-metiers">Accès direct par métier</h2>
        <p class="discret petit">Les résultats sont classés depuis {{ commune || 'toutes les communes' }} : même commune, puis communes voisines, puis les autres.</p>
        <ul class="liste-nue tuiles">
          @for (m of metiers; track m.code) {
            <li><button type="button" class="btn btn-neutre btn-bloc" (click)="chercher(m.code)">{{ m.libelle }}</button></li>
          }
        </ul>
      </section>

      <section class="grille grille-3" aria-label="Comment ça marche">
        <div class="carte"><h3>1. Comparez</h3><p class="petit">Badge vérifié, note, nombre d'avis et de prestations confirmées, visibles dès les résultats.</p></div>
        <div class="carte"><h3>2. Demandez</h3><p class="petit">Décrivez votre besoin, la date et le lieu. Le numéro du professionnel s'affiche quand il accepte.</p></div>
        <div class="carte"><h3>3. Confirmez et notez</h3><p class="petit">Après la prestation, vous la confirmez et vous laissez un avis. Seuls les clients servis peuvent noter.</p></div>
      </section>

      <section class="encart encart-ocre" aria-labelledby="t-conseils">
        <h2 id="t-conseils">Conseils contre les arnaques</h2>
        <ul class="petit">
          <li>Ne versez jamais d'acompte avant d'avoir rencontré le professionnel.</li>
          <li>Préférez un professionnel vérifié : son identité et son numéro ont été contrôlés.</li>
          <li>Un profil ou un avis vous semble suspect ? Signalez-le depuis sa fiche.</li>
        </ul>
      </section>

      @if (!comptes.courant()) {
        <section class="carte rangee-espacee">
          <p style="margin:0">Vous êtes un professionnel indépendant ? Présentez votre savoir-faire et gérez vos clients avec Servisûr Pro.</p>
          <a class="btn" routerLink="/compte/inscription">Créer un compte</a>
        </section>
      }
    </div>
  `,
  styles: `
    .bandeau { background: var(--vert-clair); border-bottom: 1px solid var(--bordure); }
    .bandeau h1 { font-size: 1.6rem; margin-top: 8px; }
    .recherche { display: grid; gap: 12px; margin-top: 12px; }
    @media (min-width: 720px) { .recherche { grid-template-columns: 1fr 1fr auto; align-items: end; } }
    .tuiles { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    @media (min-width: 720px) { .tuiles { grid-template-columns: repeat(4, 1fr); } }
  `,
})
export class AccueilPage {
  protected readonly comptes = inject(Comptes);
  private readonly router = inject(Router);
  protected readonly metiers = METIERS;
  protected readonly communes = COMMUNES;
  protected metier = '';
  protected commune: string = this.comptes.courant()?.commune ?? '';

  protected chercher(metier?: Metier): void {
    const m = metier ?? this.metier;
    this.router.navigate(['/recherche'], { queryParams: { metier: m || null, commune: this.commune || null } });
  }
}
