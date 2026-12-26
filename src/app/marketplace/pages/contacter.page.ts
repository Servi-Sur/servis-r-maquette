import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { Avatar } from '../../socle/ui/avatar.component';
import { Icone } from '../../socle/ui/icone.component';
import { Retours } from '../../socle/ui/retours.service';
import { idConversation } from '../regles/messagerie';
import { Messagerie } from '../services/messagerie.service';
import { Profils } from '../services/profils.service';
import { Fil } from '../ui/fil.component';
import { FonctionEnvoi, SaisieMessage } from '../ui/saisie-message.component';
import { BadgeVerification } from '../ui/reperes.component';

/**
 * « Contacter » depuis la fiche (FP14, R17). Si la conversation existe déjà, on l'ouvre.
 * Un visiteur peut écrire : il est invité à se connecter, et son message est gardé.
 */
@Component({
  selector: 'app-contacter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Avatar, Icone, Fil, SaisieMessage, BadgeVerification],
  template: `
    <div class="conteneur conteneur-etroit pile">
      @if (vue(); as v) {
        <p class="fil-ariane"><a [routerLink]="['/professionnels', v.compte.id]">Retour à la fiche de {{ v.compte.nom }}</a></p>
        <header class="tete">
          <app-avatar [nom]="v.compte.nom" [taille]="44" />
          <div><h1 style="margin:0">Écrire à {{ v.compte.nom }}</h1><app-badge-verification [verifie]="v.verifie" /></div>
        </header>
        <p class="aide">Décrivez votre problème et joignez des photos si vous le souhaitez. Mettez-vous d'accord sur le besoin, la date et une idée du prix, puis envoyez votre demande depuis la conversation.</p>
        @switch (etat()) {
          @case ('pro') { <p class="encart encart-ocre" role="status">La messagerie relie un client et un professionnel : connectez-vous avec un compte client pour écrire.</p> }
          @case ('non_verifie') {
            <p class="encart encart-ocre" role="status">Il faut un compte vérifié pour écrire. <a [routerLink]="['/compte/activation', comptes.courant()?.id]">Confirmer mon numéro par SMS</a></p>
          }
          @default {
            <app-fil [cote]="'client'" />
            @if (etat() === 'visiteur') {
              <p class="encart encart-bleu petit" data-test="invitation-connexion">Vous n'êtes pas connecté. Écrivez votre message : à l'envoi, vous serez invité à vous connecter, et votre message sera gardé.</p>
            }
            <app-saisie-message [cleBrouillon]="'message:' + v.compte.id" [envoi]="envoi" />
          }
        }
        <a class="btn btn-neutre" [routerLink]="['/demande', v.compte.id]"><app-icone nom="enveloppe" />Envoyer une demande sans discuter</a>
      } @else {
        <p class="vide">Professionnel introuvable.</p>
      }
    </div>
  `,
  styles: `.tete { display: flex; gap: 12px; align-items: center; } .fil-ariane { margin: 0; }`,
})
export class ContacterPage implements OnInit {
  private readonly messagerie = inject(Messagerie);
  private readonly profils = inject(Profils);
  protected readonly comptes = inject(Comptes);
  private readonly router = inject(Router);
  private readonly retours = inject(Retours);
  readonly proId = input.required<string>();
  protected readonly vue = computed(() => this.profils.vue(this.proId()));
  protected readonly etat = computed(() => {
    const c = this.comptes.courant();
    if (!c) return 'visiteur';
    if (c.role !== 'client') return 'pro';
    return this.messagerie.compteVerifie(c) ? 'client' : 'non_verifie';
  });

  ngOnInit(): void {
    const moi = this.comptes.courant();
    if (moi?.role === 'client' && this.messagerie.coupleDe(idConversation(moi.id, this.proId()))) {
      void this.router.navigate(['/messages', idConversation(moi.id, this.proId())], { replaceUrl: true });
    }
  }

  protected readonly envoi: FonctionEnvoi = (texte, photos, cle) => {
    const moi = this.comptes.courant();
    if (!moi) {
      // Le brouillon est déjà gardé : il sera retrouvé après la connexion.
      this.retours.afficher('Connectez-vous pour envoyer votre message : il est gardé.', 'info');
      void this.router.navigate(['/compte/connexion'], { queryParams: { retour: `/contacter/${this.proId()}` } });
      return { ok: false, raison: 'Connectez-vous pour envoyer votre message : il est gardé.' };
    }
    const r = this.messagerie.envoyer(moi.id, this.proId(), 'client', texte, photos, cle);
    if (r.ok) setTimeout(() => void this.router.navigate(['/messages', idConversation(moi.id, this.proId())], { replaceUrl: true }), 0);
    return r;
  };
}
