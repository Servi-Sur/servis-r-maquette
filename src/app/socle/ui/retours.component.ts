import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, viewChild } from '@angular/core';
import { Icone } from './icone.component';
import { Retours } from './retours.service';

const ICONES = { succes: 'check', info: 'info', attente: 'sablier', erreur: 'attention' } as const;

/** Zone des messages (lue par les lecteurs d'écran) et boîte de confirmation avant une action définitive. */
@Component({
  selector: 'app-retours',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  template: `
    <div class="messages" aria-live="polite" role="status">
      @for (m of retours.messages(); track m.id) {
        <div class="message" [class]="'message ' + (m.genre === 'erreur' ? 'erreur-message' : m.genre)">
          <app-icone [nom]="icones[m.genre]" />
          <span>{{ m.texte }}</span>
          <button type="button" class="btn btn-lien fermer" (click)="retours.fermer(m.id)" aria-label="Fermer le message">
            <app-icone nom="fermer" [taille]="18" />
          </button>
        </div>
      }
    </div>
    <dialog #dialogue class="dialogue" (cancel)="repondre(false, $event)" aria-labelledby="titre-confirmation">
      @if (retours.confirmation(); as c) {
        <h2 id="titre-confirmation">{{ c.titre }}</h2>
        <p>{{ c.message }}</p>
        <div class="rangee actions">
          <button type="button" class="btn btn-neutre" (click)="repondre(false)">{{ c.annuler ?? 'Annuler' }}</button>
          <button type="button" class="btn" [class.btn-primaire]="!c.danger" [class.btn-danger]="c.danger" [class.btn-plein]="c.danger"
            (click)="repondre(true)">{{ c.confirmer }}</button>
        </div>
      }
    </dialog>
  `,
  styles: `
    .messages { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(16px + var(--hauteur-bas)); z-index: 60; width: min(560px, calc(100% - 24px));
      display: flex; flex-direction: column; gap: 8px; }
    .message { display: flex; gap: 10px; align-items: center; padding: 6px 6px 6px 14px; border-radius: var(--rayon); font-size: .875rem;
      background: var(--vert-statut-clair); box-shadow: 0 8px 24px rgba(22, 33, 28, .12); }
    .message > app-icone { color: var(--vert-statut); }
    .message > span { flex: 1; min-width: 0; }
    .info { background: var(--bleu-clair); } .info > app-icone { color: var(--bleu); }
    .attente { background: var(--ocre-clair); } .attente > app-icone { color: var(--ocre-texte); }
    .erreur-message { background: var(--rouge-clair); } .erreur-message > app-icone { color: var(--rouge-statut); }
    .fermer { min-width: 44px; padding: 0; --encre: var(--texte); --fond-survol: rgba(22, 33, 28, .08); --fond-appui: rgba(22, 33, 28, .14); }
    .dialogue { border: 0; border-radius: var(--rayon-bloc); padding: 20px; width: min(460px, calc(100% - 24px)); color: var(--texte);
      box-shadow: 0 8px 24px rgba(22, 33, 28, .12); }
    .dialogue::backdrop { background: rgba(22, 33, 28, .45); }
    .actions { justify-content: flex-end; margin-top: 16px; }
  `,
})
export class RetoursComponent {
  protected readonly retours = inject(Retours);
  protected readonly icones = ICONES;
  private readonly dialogue = viewChild.required<ElementRef<HTMLDialogElement>>('dialogue');

  constructor() {
    effect(() => {
      const d = this.dialogue().nativeElement;
      const ouverte = !!this.retours.confirmation();
      if (ouverte && !d.open) d.showModal();
      if (!ouverte && d.open) d.close();
    });
  }

  protected repondre(ok: boolean, evenement?: Event): void {
    evenement?.preventDefault();
    this.retours.confirmation()?.resoudre(ok);
  }
}
