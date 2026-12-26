import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Horloge } from '../../socle/horloge.service';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Avatar } from '../../socle/ui/avatar.component';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe, TelephonePipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { Crm } from '../services/crm.service';

/**
 * R15 : « Partager sur WhatsApp ». Écran WhatsApp simulé, ouvert dans la conversation du client,
 * avec un message prérempli que le professionnel relit et envoie lui-même. Le vrai WhatsApp ne s'ouvre pas.
 */
@Component({
  selector: 'app-partage-whatsapp',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NgTemplateOutlet, RouterLink, AccesRefuse, Avatar, Icone, DateFrPipe, TelephonePipe],
  template: `
    @if (preparation(); as p) {
      @if (!p.ok) {
        <app-acces-refuse [message]="p.raison" retour="/espace-pro/devis" />
      } @else {
        <div class="pile">
          <a class="btn-lien" [routerLink]="retour()"><app-icone nom="gauche" [taille]="16" />Retour au document</a>
          <h1>Partager sur WhatsApp</h1>
          <p class="encart encart-bleu">Maquette : WhatsApp ne s'ouvre pas et les numéros sont fictifs. L'écran ci-dessous simule la conversation du client.</p>

          <section class="telephone" aria-label="WhatsApp (simulé)" data-test="whatsapp-simule">
            <header class="wa-tete">
              <app-avatar [nom]="p.client.nom" [taille]="36" />
              <div><p class="gras">{{ p.client.nom }}</p><p class="petit">{{ p.client.telephone | telephone }}</p></div>
              <span class="wa-etiquette">WhatsApp (simulé)</span>
            </header>
            <div class="wa-fil">
              @if (envoye()) {
                <div class="bulle">
                  <ng-container *ngTemplateOutlet="carte" />
                  <p class="texte">{{ message }}</p>
                  <p class="meta">{{ heure() | dateFr: 'heure' }} · <app-icone nom="check" [taille]="12" />Envoyé</p>
                </div>
              } @else {
                <p class="petit centre discret">Relisez le message, puis appuyez sur Envoyer.</p>
              }
            </div>
            @if (!envoye()) {
              <form class="wa-saisie" (ngSubmit)="envoyer()">
                <ng-container *ngTemplateOutlet="carte" />
                <label for="msg" class="visuellement-cache">Message</label>
                <textarea id="msg" name="msg" rows="6" [(ngModel)]="message" data-test="whatsapp-message"></textarea>
                <button type="submit" class="btn btn-primaire" data-test="whatsapp-envoyer"><app-icone nom="droite" />Envoyer</button>
              </form>
            }
          </section>

          <ng-template #carte>
            <div class="apercu" data-test="apercu-lien">
              <img src="images/icone.svg" alt="" width="44" height="44" />
              <div>
                <p class="gras">{{ p.apercu.titre }}</p>
                <p class="petit">{{ p.apercu.sousTitre }}</p>
                <p class="petit discret">{{ p.apercu.domaine }}</p>
              </div>
            </div>
          </ng-template>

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
  styles: `
    .telephone { max-width: 420px; border: 1px solid var(--bordure); border-radius: 16px; overflow: hidden; background: #f4f1ea; }
    .wa-tete { display: flex; align-items: center; gap: 10px; padding: 10px 12px; background: var(--vert); color: #fff; }
    .wa-tete p { margin: 0; }
    .wa-etiquette { margin-left: auto; font-size: .75rem; border: 1px solid #ffffff99; border-radius: 999px; padding: 2px 8px; }
    .wa-fil { min-height: 120px; padding: 12px; display: flex; flex-direction: column; justify-content: flex-end; }
    .bulle { align-self: flex-end; max-width: 92%; background: #dff3e6; border-radius: 10px 10px 2px 10px; padding: 8px; }
    .bulle .texte { white-space: pre-wrap; margin: 6px 0 2px; word-break: break-word; }
    .meta { margin: 0; font-size: .75rem; color: var(--gris); text-align: right; display: flex; gap: 4px; justify-content: flex-end; align-items: center; }
    .wa-saisie { display: grid; gap: 8px; padding: 10px; background: #fff; border-top: 1px solid var(--bordure); }
    .wa-saisie textarea { width: 100%; font: inherit; padding: 8px; border: 1px solid var(--bordure); border-radius: 8px; resize: vertical; }
    .apercu { display: flex; gap: 10px; align-items: center; background: #fff; border-left: 4px solid var(--vert); border-radius: 6px; padding: 8px; }
    .apercu p { margin: 0; }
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
  protected message = '';
  private readonly genre = computed<'devis' | 'facture'>(() => (this.type() === 'facture' ? 'facture' : 'devis'));
  protected readonly retour = computed(() => `/espace-pro/${this.genre() === 'facture' ? 'factures' : 'devis'}/${this.id()}`);
  protected readonly preparation = signal<ReturnType<Crm['preparerPartage']> | null>(null);

  ngOnInit(): void {
    // Le lien temporaire est créé à l'ouverture de l'écran de partage (ou le lien encore valide est repris).
    const p = this.crm.preparerPartage(this.genre(), this.id(), location.href.split('#')[0], location.host || 'servisur');
    if (p.ok) this.message = p.message;
    this.preparation.set(p);
  }

  protected envoyer(): void {
    const err = this.crm.envoyerPartage(this.genre(), this.id(), this.message);
    if (err) {
      this.retours.afficher(err, 'erreur');
      return;
    }
    this.heure.set(this.horloge.maintenant());
    this.envoye.set(true);
    this.retours.afficher('Message envoyé (simulé). Il est visible dans la boîte d\'envoi de la barre de démo.');
  }
}
