import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../comptes.service';
import { Icone } from './icone.component';

/** Écran « Accès refusé » : affiché quand un utilisateur ouvre une donnée qui ne lui appartient pas (R7, FA8). */
@Component({
  selector: 'app-acces-refuse',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icone],
  template: `
    <section class="carte refus" role="alert" aria-labelledby="titre-refus">
      <app-icone nom="bouclier" [taille]="40" />
      <h1 id="titre-refus">Accès refusé</h1>
      <p>{{ message() }}</p>
      @if (comptes.courant(); as c) {
        <p class="discret petit">Vous êtes connecté en tant que {{ c.nom }}. Chaque professionnel ne voit que son propre fichier clients, ses devis et ses factures.</p>
      }
      <div class="rangee" style="justify-content:center">
        <a class="btn btn-primaire" [routerLink]="retour()">Revenir à mon espace</a>
      </div>
    </section>
  `,
  styles: `.refus { max-width: 560px; margin: 32px auto; text-align: center; border-color: var(--rouge); border-width: 2px; }
    .refus app-icone { color: var(--rouge); margin-bottom: 8px; }`,
})
export class AccesRefuse {
  protected readonly comptes = inject(Comptes);
  readonly message = input("Ce contenu appartient à un autre compte. Vous n'avez pas le droit de le consulter.");
  readonly retour = input('/');
}

@Component({
  selector: 'app-page-acces-refuse',
  imports: [AccesRefuse],
  template: `<div class="conteneur"><app-acces-refuse message="Cet espace est réservé à un autre type de compte." [retour]="'/'" /></div>`,
})
export class PageAccesRefuse {}

@Component({
  selector: 'app-introuvable',
  imports: [RouterLink],
  template: `<div class="conteneur conteneur-etroit centre"><h1>Page introuvable</h1>
    <p>Cette adresse ne correspond à aucun écran de la maquette.</p><a class="btn btn-primaire" routerLink="/">Retour à l'accueil</a></div>`,
})
export class PageIntrouvable {}
