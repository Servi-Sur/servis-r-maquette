import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Comptes } from '../comptes.service';
import { Compte, Role } from '../socle.modeles';
import { Avatar } from '../ui/avatar.component';
import { TelephonePipe } from '../ui/pipes';

export function accueilDuRole(role: Role | 'visiteur'): string {
  return role === 'pro' ? '/espace-pro' : role === 'admin' ? '/admin' : '/';
}

const LIBELLES: Record<string, string> = {
  actif: 'Actif',
  a_activer: 'À activer',
  suspendu: 'Suspendu',
};

/** Connexion par choix d'un compte de démo : aucun mot de passe dans la maquette. */
@Component({
  selector: 'app-connexion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Avatar, TelephonePipe],
  template: `
    <div class="conteneur conteneur-etroit pile">
      <h1>Se connecter</h1>
      <p class="encart encart-bleu">Maquette : choisissez un compte de démo. Dans le vrai produit, la connexion se fait par numéro de téléphone et code.</p>
      @for (g of groupes(); track g.titre) {
        <section class="pile-petite" [attr.aria-labelledby]="'g-' + g.role">
          <h2 [id]="'g-' + g.role">{{ g.titre }}</h2>
          <ul class="liste-nue grille grille-2">
            @for (c of g.comptes; track c.id) {
              <li>
                <button type="button" class="carte compte" (click)="choisir(c)" [disabled]="c.statut === 'suspendu'">
                  <app-avatar [nom]="c.nom" [taille]="40" />
                  <span class="texte">
                    <span class="gras">{{ c.nom }}</span>
                    <span class="petit discret">{{ c.commune }} · {{ c.telephone | telephone }}</span>
                    @if (c.statut !== 'actif') { <span class="petit">{{ libelles[c.statut] ?? c.statut }}</span> }
                  </span>
                </button>
              </li>
            }
          </ul>
        </section>
      }
      <p>Pas encore de compte ? <a routerLink="/compte/inscription">Créer un compte</a></p>
    </div>
  `,
  styles: `.compte { display: flex; gap: 12px; align-items: center; width: 100%; text-align: left; font: inherit; cursor: pointer; min-height: 64px; }
    .compte:hover:not([disabled]) { border-color: var(--vert); }
    .compte[disabled] { opacity: .6; cursor: not-allowed; }
    .texte { display: flex; flex-direction: column; }`,
})
export class ConnexionPage {
  private readonly comptes = inject(Comptes);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly libelles = LIBELLES;

  protected readonly groupes = computed(() => {
    const tous = this.comptes.tous().filter((c) => c.statut !== 'supprime');
    return [
      { role: 'client', titre: 'Clients', comptes: tous.filter((c) => c.role === 'client') },
      { role: 'pro', titre: 'Professionnels', comptes: tous.filter((c) => c.role === 'pro') },
      { role: 'admin', titre: 'Administration', comptes: tous.filter((c) => c.role === 'admin') },
    ];
  });

  protected choisir(c: Compte): void {
    if (c.statut === 'a_activer') {
      this.router.navigate(['/compte/activation', c.id]);
      return;
    }
    this.comptes.connecter(c.id);
    const retour = this.route.snapshot.queryParamMap.get('retour');
    this.router.navigateByUrl(retour ?? accueilDuRole(c.role));
  }
}
