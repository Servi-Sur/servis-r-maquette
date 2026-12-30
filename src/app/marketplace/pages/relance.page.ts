import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Icone } from '../../socle/ui/icone.component';
import { Retours } from '../../socle/ui/retours.service';
import { ApercuWhatsapp, Whatsapp } from '../../socle/ui/whatsapp.component';
import { Messagerie } from '../services/messagerie.service';

/**
 * R21 : « Relancer sur WhatsApp ». Écran WhatsApp simulé, message prérempli et modifiable, lien vers
 * la conversation qui demande de se connecter. L'aperçu du lien ne montre rien de la discussion.
 */
@Component({
  selector: 'app-relance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse, Icone, Whatsapp],
  template: `
    @if (preparation(); as p) {
      @if (!p.ok) {
        <div class="conteneur"><app-acces-refuse [message]="p.raison" [retour]="retour()" /></div>
      } @else {
        <div class="pile" [class.conteneur]="p.cote === 'client'" [class.conteneur-etroit]="p.cote === 'client'">
          <a class="btn btn-lien" [routerLink]="retour()"><app-icone nom="gauche" [taille]="16" />Retour à la conversation</a>
          <h1>Relancer sur WhatsApp</h1>
          <p class="encart encart-bleu">Maquette : WhatsApp ne s'ouvre pas et les numéros sont fictifs. L'écran ci-dessous simule la conversation WhatsApp avec {{ p.destinataire.nom }}.</p>
          <app-whatsapp [nom]="p.destinataire.nom" [telephone]="p.destinataire.telephone" [apercu]="apercu" [(message)]="message" [envoye]="envoye()" [heure]="heure()" (envoyer)="envoyer()" />
          <p class="aide">Le lien ouvre la conversation sur Servisûr, après connexion. Une personne étrangère à la conversation voit « Accès refusé ».
            L'aperçu du lien ne montre rien de la discussion.</p>
          @if (envoye()) { <a class="btn btn-neutre" [routerLink]="retour()">Retour à la conversation</a> }
        </div>
      }
    }
  `,
})
export class RelancePage implements OnInit {
  private readonly messagerie = inject(Messagerie);
  private readonly comptes = inject(Comptes);
  private readonly horloge = inject(Horloge);
  private readonly retours = inject(Retours);
  readonly id = input.required<string>();
  protected readonly preparation = signal<ReturnType<Messagerie['preparerRelance']> | null>(null);
  protected readonly message = signal('');
  protected readonly envoye = signal(false);
  protected readonly heure = signal('');
  protected readonly apercu: ApercuWhatsapp = {
    titre: 'Servisûr : conversation privée',
    sousTitre: 'Connectez-vous pour lire la discussion',
    domaine: (typeof location !== 'undefined' && location.host) || 'servisur',
  };
  protected readonly retour = computed(() => `${this.comptes.role() === 'pro' ? '/espace-pro/messages' : '/messages'}/${this.id()}`);

  ngOnInit(): void {
    const p = this.messagerie.preparerRelance(this.id(), this.comptes.courant()?.id ?? '', location.href.split('#')[0]);
    if (p.ok) this.message.set(p.message);
    this.preparation.set(p);
  }

  protected envoyer(): void {
    const err = this.messagerie.envoyerRelance(this.id(), this.comptes.courant()?.id ?? '', this.message());
    if (err) {
      this.retours.afficher(err, 'erreur');
      return;
    }
    this.heure.set(this.horloge.maintenant());
    this.envoye.set(true);
    this.retours.afficher("Relance envoyée (simulée). Elle est visible dans la boîte d'envoi de la barre de démo.");
  }
}
