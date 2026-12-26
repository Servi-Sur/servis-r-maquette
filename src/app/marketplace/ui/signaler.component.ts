import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { Icone } from '../../socle/ui/icone.component';
import { Retours } from '../../socle/ui/retours.service';
import { CibleSignalement, MOTIFS_SIGNALEMENT } from '../modeles';
import { Moderation } from '../services/moderation.service';

/** FP12 : signaler un profil ou un avis en 2 actions (« Signaler », puis le motif). */
@Component({
  selector: 'app-signaler',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, RouterLink],
  template: `
    @if (envoye()) {
      <span class="pastille ton-gris"><app-icone nom="check" [taille]="14" />Signalement envoyé</span>
    } @else if (!comptes.courant()) {
      <a class="btn btn-lien petit" routerLink="/compte/connexion"><app-icone nom="drapeau" [taille]="16" />Se connecter pour signaler</a>
    } @else {
      <button type="button" class="btn btn-lien petit" [attr.aria-expanded]="ouvert()" (click)="ouvert.set(!ouvert())">
        <app-icone nom="drapeau" [taille]="16" />Signaler {{ libelle() }}
      </button>
      @if (ouvert()) {
        <div class="motifs" role="group" [attr.aria-label]="'Motif du signalement ' + libelle()">
          @for (m of motifs; track m) {
            <button type="button" class="btn btn-neutre petit" (click)="envoyer(m)">{{ m }}</button>
          }
        </div>
      }
    }
  `,
  styles: `.motifs { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }`,
})
export class Signaler {
  protected readonly comptes = inject(Comptes);
  private readonly moderation = inject(Moderation);
  private readonly retours = inject(Retours);
  readonly cible = input.required<CibleSignalement>();
  readonly libelle = input('ce contenu');
  protected readonly motifs = MOTIFS_SIGNALEMENT;
  protected readonly ouvert = signal(false);
  protected readonly envoye = signal(false);

  protected envoyer(motif: string): void {
    const c = this.comptes.courant();
    if (!c) return;
    this.moderation.signaler(this.cible(), motif, c.id);
    this.envoye.set(true);
    this.retours.afficher("Merci. L'équipe de modération traite les signalements sous 72 h.");
  }
}
