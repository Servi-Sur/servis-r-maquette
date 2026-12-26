import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Communication } from '../../socle/communication.service';
import { EtatSocleService } from '../../socle/etat-socle';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe, TelephonePipe } from '../../socle/ui/pipes';
import { Demo } from '../demo.service';

/** Boîte d'envoi simulée et journal des événements entre marketplace et CRM. */
@Component({
  selector: 'app-panneau-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone, DateFrPipe, TelephonePipe],
  template: `
    <aside class="panneau" [attr.aria-label]="demo.panneau() === 'envoi' ? 'Boîte d\\'envoi simulée' : 'Journal des événements'">
      <div class="tete">
        <div class="onglets-bd" role="tablist">
          <button type="button" role="tab" [attr.aria-selected]="demo.panneau() === 'envoi'" (click)="demo.panneau.set('envoi')">Boîte d'envoi</button>
          <button type="button" role="tab" [attr.aria-selected]="demo.panneau() === 'journal'" (click)="demo.panneau.set('journal')">Journal</button>
        </div>
        <button type="button" class="fermer" (click)="demo.panneau.set(null)" aria-label="Fermer le panneau"><app-icone nom="fermer" /></button>
      </div>
      <div class="corps">
        @if (demo.panneau() === 'envoi') {
          <p class="intro">Rôle de MessagePit : les SMS (codes de vérification) et les messages WhatsApp « envoyés » par la maquette. Rien ne part réellement.</p>
          @if (com.boiteEnvoi().length === 0) { <p class="intro">Aucun message.</p> }
          <ul class="liste-nue">
            @for (m of com.boiteEnvoi(); track m.id) {
              <li class="message">
                <div class="meta">
                  <span class="canal" [class.wa]="m.canal === 'whatsapp'">{{ m.canal === 'sms' ? 'SMS' : 'WhatsApp' }}{{ m.sens === 'entrant' ? ' reçu par Servisûr' : '' }}</span>
                  <span>{{ m.date | dateFr: 'court' }} {{ m.date | dateFr: 'heure' }}</span>
                </div>
                <p class="adr">De {{ m.canal === 'whatsapp' ? (m.de | telephone) : m.de }} à {{ m.canal === 'whatsapp' ? (m.a | telephone) : m.a }}</p>
                <p class="objet">{{ m.objet }}</p>
                <p class="texte">{{ m.corps }}</p>
              </li>
            }
          </ul>
        } @else {
          <p class="intro">Événements échangés par le bus entre la marketplace, le CRM et le socle, en langage clair. Les deux domaines ne se lisent jamais directement.</p>
          @if (journal().length === 0) { <p class="intro">Aucun événement pour l'instant. Faites une action dans l'application.</p> }
          <ol class="liste-nue">
            @for (e of journal(); track e.id) {
              <li class="evt">
                <div class="meta">
                  <span class="flux"><span class="dom" [attr.data-d]="e.de">{{ e.de }}</span> → @for (v of e.vers; track v) { <span class="dom" [attr.data-d]="v">{{ v }}</span> }</span>
                  <span>{{ e.date | dateFr: 'court' }} {{ e.date | dateFr: 'heure' }}</span>
                </div>
                <p class="type">{{ e.type }}</p>
                <p class="texte">{{ e.texte }}</p>
              </li>
            }
          </ol>
        }
      </div>
    </aside>
  `,
  styles: `
    .panneau { position: fixed; right: 0; top: 0; bottom: 0; width: min(440px, 100%); background: #1f2427; color: #eef1ef; z-index: 45;
      display: flex; flex-direction: column; border-left: 3px solid var(--ocre); font-size: .9rem; }
    .tete { display: flex; justify-content: space-between; align-items: center; padding: 6px 8px; border-bottom: 1px solid #3c4449; }
    .onglets-bd { display: flex; gap: 4px; }
    .onglets-bd button, .fermer { min-height: 44px; padding: 4px 12px; background: none; border: 1px solid transparent; color: #eef1ef; font: inherit; border-radius: 6px; cursor: pointer; }
    .onglets-bd [aria-selected='true'] { border-color: #eef1ef; font-weight: 700; }
    .fermer { min-width: 44px; }
    .corps { overflow-y: auto; padding: 8px 12px 24px; }
    .intro { color: #b9c2be; margin: 4px 0 8px; }
    .message, .evt { border: 1px solid #3c4449; border-radius: 8px; padding: 8px 10px; margin-bottom: 8px; background: #262c2f; }
    .meta { display: flex; justify-content: space-between; gap: 8px; color: #b9c2be; font-size: .8rem; flex-wrap: wrap; }
    .canal { font-weight: 700; color: #ffd9a3; } .canal.wa { color: #9be3b9; }
    .adr { margin: 2px 0; color: #b9c2be; font-size: .8rem; word-break: break-all; }
    .objet, .type { margin: 2px 0; font-weight: 700; }
    .type { font-family: ui-monospace, monospace; font-size: .8rem; color: #ffd9a3; }
    .texte { margin: 0; white-space: pre-wrap; }
    .dom { display: inline-block; padding: 0 6px; border-radius: 4px; background: #3c4449; font-weight: 700; color: #fff; }
    .dom[data-d='Marketplace'] { background: #1d5b47; } .dom[data-d='CRM'] { background: #1f4e79; } .dom[data-d='Socle'] { background: #5a4632; }
    .fermer:focus-visible, .onglets-bd button:focus-visible { outline: 3px solid var(--ocre); }
    @media print { .panneau { display: none; } }
  `,
})
export class PanneauDemo {
  protected readonly demo = inject(Demo);
  protected readonly com = inject(Communication);
  private readonly socle = inject(EtatSocleService);
  protected readonly journal = computed(() => this.socle.etat().journal);
}
