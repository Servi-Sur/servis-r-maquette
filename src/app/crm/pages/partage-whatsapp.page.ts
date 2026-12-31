import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Horloge } from '../../socle/horloge.service';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe } from '../../socle/ui/pipes';
import { Whatsapp } from '../../socle/ui/whatsapp.component';
import { Retours } from '../../socle/ui/retours.service';
import { Crm } from '../services/crm.service';

/**
 * R15 : « Partager sur WhatsApp ». Écran WhatsApp simulé, ouvert dans la conversation du client,
 * avec un message prérempli que le professionnel relit et envoie lui-même. Le vrai WhatsApp ne s'ouvre pas.
 */
@Component({
  selector: 'app-partage-whatsapp',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse, Icone, DateFrPipe, Whatsapp],
  template: `
    @if (preparation(); as p) {
      @if (!p.ok) {
        <app-acces-refuse [message]="p.raison" retour="/espace-pro/devis" />
      } @else {
        <div class="pile">
          <a class="btn btn-lien" [routerLink]="retour()"><app-icone nom="gauche" [taille]="16" />Retour au document</a>
          <h1>Partager sur WhatsApp</h1>
          <p class="encart encart-bleu">Maquette : WhatsApp ne s'ouvre pas et les numéros sont fictifs. L'écran ci-dessous simule la conversation du client.</p>

          <app-whatsapp [nom]="p.client.nom" [telephone]="p.client.telephone" [apercu]="p.apercu" [(message)]="message" [envoye]="envoye()" [heure]="heure()" (envoyer)="envoyer()" />

          <p class="aide">L'aperçu du lien montre le logo, le type de document et votre nom, jamais le montant ni le nom du client.
            Le lien est valable jusqu'au {{ p.lien.expireLe | dateFr: 'date' }}.</p>
          @if (envoye()) {
            <div class="rangee">
              <a class="btn btn-neutre" [routerLink]="['/document', p.lien.jeton]" data-test="ouvrir-lien"><app-icone nom="oeil" />Ouvrir le lien comme le client</a>
              <a class="btn btn-neutre" [routerLink]="retour()">Retour au document</a>
            </div>
          }
        </div>
      }
    }
  `,
})
export class PartageWhatsappPage implements OnInit {
  private readonly crm = inject(Crm);
  private readonly horloge = inject(Horloge);
  private readonly retours = inject(Retours);
  readonly type = input.required<string>();
  readonly id = input.required<string>();

  protected readonly envoye = signal(false);
  protected readonly heure = signal('');
  protected readonly message = signal('');
  private readonly genre = computed<'devis' | 'facture'>(() => (this.type() === 'facture' ? 'facture' : 'devis'));
  protected readonly retour = computed(() => `/espace-pro/${this.genre() === 'facture' ? 'factures' : 'devis'}/${this.id()}`);
  protected readonly preparation = signal<ReturnType<Crm['preparerPartage']> | null>(null);

  ngOnInit(): void {
    // Le lien temporaire est créé à l'ouverture de l'écran de partage (ou le lien encore valide est repris).
    const p = this.crm.preparerPartage(this.genre(), this.id(), location.href.split('#')[0], location.host || 'servisur');
    if (p.ok) this.message.set(p.message);
    this.preparation.set(p);
  }

  protected envoyer(): void {
    const err = this.crm.envoyerPartage(this.genre(), this.id(), this.message());
    if (err) {
      this.retours.afficher(err, 'erreur');
      return;
    }
    this.heure.set(this.horloge.maintenant());
    this.envoye.set(true);
    this.retours.afficher('Message envoyé (simulé). Il est visible dans la boîte d\'envoi de la barre de démo.');
  }
}
