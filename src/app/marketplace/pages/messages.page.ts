import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { Avatar } from '../../socle/ui/avatar.component';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe } from '../../socle/ui/pipes';
import { apercuMessage, dernierMessage } from '../regles/messagerie';
import { Messagerie } from '../services/messagerie.service';
import { PreferenceRelance } from '../ui/preference-relance.component';

/** FP14 : liste des conversations du client ou du professionnel, dernier message et non lus. */
@Component({
  selector: 'app-messages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Avatar, Icone, DateFrPipe, PreferenceRelance],
  template: `
    <div class="pile" [class.conteneur]="!estPro()" [class.conteneur-etroit]="!estPro()">
      <h1>Messages</h1>
      @if (liste().length === 0) {
        <div class="carte vide-liste" data-test="messages-vide">
          <app-icone nom="message" [taille]="36" />
          <p class="gras">Aucune conversation pour le moment</p>
          @if (estPro()) {
            <p class="petit">Les clients qui vous écrivent depuis votre fiche apparaîtront ici, avec leurs demandes et vos devis.</p>
          } @else {
            <p class="petit">Écrivez à un professionnel depuis sa fiche avant d'envoyer votre demande : c'est conseillé, pas obligatoire.</p>
            <a class="btn btn-primaire" routerLink="/">Trouver un professionnel</a>
          }
        </div>
      } @else {
        <ul class="liste-nue liste-conv" data-test="liste-conversations">
          @for (l of liste(); track l.id) {
            <li>
              <a class="carte carte-lien conv" [routerLink]="[base(), l.id]" [class.non-lue]="l.nonLus > 0" data-test="conversation">
                <app-avatar [nom]="l.nom" [taille]="44" />
                <span class="corps">
                  <span class="rangee-espacee"><span class="gras">{{ l.nom }}</span><span class="petit discret">{{ l.date | dateFr: 'court' }}</span></span>
                  <span class="petit apercu">{{ l.apercu }}</span>
                </span>
                @if (l.nonLus > 0) { <span class="compteur" data-test="non-lus">{{ l.nonLus }}<span class="visuellement-cache"> non lus</span></span> }
              </a>
            </li>
          }
        </ul>
      }
      <section class="carte pile-petite" aria-labelledby="t-pref">
        <h2 id="t-pref" style="font-size:1.05rem;margin:0">Relance sur WhatsApp</h2>
        <p class="petit" style="margin:0">Après l'acceptation d'une demande, chacun peut relancer l'autre sur WhatsApp. Avant, seulement si la personne relancée l'a autorisé ici.</p>
        <app-preference-relance />
      </section>
    </div>
  `,
  styles: `
    .liste-conv { display: grid; gap: 8px; }
    .conv { display: grid; grid-template-columns: auto 1fr auto; gap: 10px; align-items: center; }
    .corps { display: grid; gap: 2px; min-width: 0; }
    .apercu { color: var(--gris); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .non-lue .apercu { color: var(--texte); font-weight: 700; }
    .compteur { background: var(--ocre); color: #1b2420; border-radius: 999px; font-size: .8rem; font-weight: 700; padding: 2px 8px; }
    .vide-liste { text-align: center; display: grid; gap: 6px; justify-items: center; }
    .vide-liste p { margin: 0; }
  `,
})
export class MessagesPage {
  private readonly messagerie = inject(Messagerie);
  private readonly comptes = inject(Comptes);
  protected readonly estPro = computed(() => this.comptes.courant()?.role === 'pro');
  protected readonly base = computed(() => (this.estPro() ? '/espace-pro/messages' : '/messages'));
  protected readonly liste = computed(() => {
    const moi = this.comptes.courant();
    if (!moi) return [];
    return this.messagerie.duCompte(moi.id).map(({ conversation: c, cote, nonLus }) => {
      const m = dernierMessage(c);
      return {
        id: c.id,
        nom: this.comptes.nom(cote === 'client' ? c.proCompteId : c.clientCompteId),
        date: m?.date ?? c.creeLe,
        apercu: apercuMessage(m, cote),
        nonLus,
      };
    });
  });
}
