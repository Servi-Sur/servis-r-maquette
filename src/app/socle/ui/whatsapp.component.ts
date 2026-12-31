import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Avatar } from './avatar.component';
import { Icone } from './icone.component';
import { DateFrPipe, TelephonePipe } from './pipes';

export interface ApercuWhatsapp {
  titre: string;
  sousTitre: string;
  domaine: string;
}

/**
 * Écran WhatsApp simulé (R15, R21) : message prérempli et modifiable, aperçu du lien, bouton Envoyer.
 * Le vrai WhatsApp ne s'ouvre jamais : les numéros sont fictifs.
 */
@Component({
  selector: 'app-whatsapp',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Avatar, Icone, DateFrPipe, TelephonePipe],
  template: `
    <section class="telephone" aria-label="WhatsApp (simulé)" data-test="whatsapp-simule">
      <header class="wa-tete">
        <app-avatar [nom]="nom()" [taille]="36" />
        <div><p class="gras">{{ nom() }}</p><p class="petit">{{ telephone() | telephone }}</p></div>
        <span class="wa-etiquette">WhatsApp (simulé)</span>
      </header>
      <div class="wa-fil">
        @if (envoye()) {
          <div class="bulle">
            @if (apercu(); as a) {
              <div class="apercu"><img src="images/icone.svg" alt="" width="44" height="44" /><div><p class="gras">{{ a.titre }}</p><p class="petit">{{ a.sousTitre }}</p><p class="petit discret">{{ a.domaine }}</p></div></div>
            }
            <p class="texte">{{ message() }}</p>
            <p class="meta">{{ heure() | dateFr: 'heure' }} · <app-icone nom="check" [taille]="12" />Envoyé</p>
          </div>
        } @else {
          <p class="petit centre discret">Relisez le message, modifiez-le si besoin, puis appuyez sur Envoyer.</p>
        }
      </div>
      @if (!envoye()) {
        <form class="wa-saisie" (ngSubmit)="envoyer.emit()">
          @if (apercu(); as a) {
            <div class="apercu" data-test="apercu-lien"><img src="images/icone.svg" alt="" width="44" height="44" /><div><p class="gras">{{ a.titre }}</p><p class="petit">{{ a.sousTitre }}</p><p class="petit discret">{{ a.domaine }}</p></div></div>
          }
          <label for="msg" class="visuellement-cache">Message</label>
          <textarea id="msg" name="msg" rows="6" [ngModel]="message()" (ngModelChange)="message.set($event)" data-test="whatsapp-message"></textarea>
          <button type="submit" class="btn btn-primaire" data-test="whatsapp-envoyer"><app-icone nom="droite" />Envoyer</button>
        </form>
      }
    </section>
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
    .wa-saisie textarea { width: 100%; font: inherit; font-size: var(--texte-champ); padding: 8px; border: 1px solid var(--bordure-champ); border-radius: var(--rayon); resize: vertical; }
    .apercu { display: flex; gap: 10px; align-items: center; background: #fff; border-left: 4px solid var(--vert); border-radius: 6px; padding: 8px; }
    .apercu p { margin: 0; }
  `,
})
export class Whatsapp {
  readonly nom = input.required<string>();
  readonly telephone = input.required<string>();
  readonly apercu = input<ApercuWhatsapp | null>(null);
  readonly message = model.required<string>();
  readonly envoye = input(false);
  readonly heure = input('');
  readonly envoyer = output<void>();
}
