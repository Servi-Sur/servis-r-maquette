import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Horloge } from '../../socle/horloge.service';
import { ajouterJours, jourDe } from '../../socle/temps';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { RendezVous } from '../modeles';
import { rdvDuJour, semaine } from '../regles/planning';
import { Crm } from '../services/crm.service';
import { StatutRdvComponent } from '../ui/statuts.component';

/** FP7 : planning par jour et par semaine, avec les clients hors plateforme ; rappel la veille. */
@Component({
  selector: 'app-planning',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, NgTemplateOutlet, RouterLink, Icone, DateFrPipe, StatutRdvComponent],
  template: `
    <div class="pile">
      <div class="titre-page">
        <h1>Planning</h1>
        <button type="button" class="btn btn-primaire" (click)="formOuvert.set(!formOuvert())" [attr.aria-expanded]="formOuvert()"><app-icone nom="plus" />Nouveau rendez-vous</button>
      </div>

      @if (formOuvert()) {
        <form class="carte pile-petite" (ngSubmit)="ajouter()" aria-label="Nouveau rendez-vous">
          <div class="grille grille-2">
            <div class="champ">
              <label for="rdv-client">Client</label>
              <select id="rdv-client" name="client" [(ngModel)]="n.ficheId">
                <option value="">Choisir…</option>
                @for (f of crm.fiches(); track f.id) { <option [value]="f.id">{{ f.nom }}</option> }
              </select>
            </div>
            <div class="champ">
              <label for="rdv-date">Date et heure</label>
              <input id="rdv-date" name="date" type="datetime-local" [(ngModel)]="n.date" />
            </div>
            <div class="champ">
              <label for="rdv-objet">Objet</label>
              <input id="rdv-objet" name="objet" type="text" [(ngModel)]="n.objet" />
            </div>
            <div class="champ">
              <label for="rdv-lieu">Lieu (facultatif)</label>
              <input id="rdv-lieu" name="lieu" type="text" placeholder="Commune, quartier, repère" [(ngModel)]="n.lieu" />
            </div>
          </div>
          @if (erreur()) { <p class="erreur" role="alert">{{ erreur() }}</p> }
          <div class="rangee"><button type="submit" class="btn btn-primaire">Ajouter au planning</button>
            <button type="button" class="btn btn-neutre" (click)="formOuvert.set(false)">Fermer</button></div>
        </form>
      }

      <div class="rangee-espacee">
        <div class="onglets" role="tablist" aria-label="Vue du planning" style="margin:0;border:0">
          <button type="button" role="tab" [attr.aria-selected]="vue() === 'jour'" (click)="vue.set('jour')">Jour</button>
          <button type="button" role="tab" [attr.aria-selected]="vue() === 'semaine'" (click)="vue.set('semaine')">Semaine</button>
        </div>
        <div class="rangee">
          <button type="button" class="btn btn-neutre" (click)="decaler(-1)" [attr.aria-label]="vue() === 'jour' ? 'Jour précédent' : 'Semaine précédente'"><app-icone nom="gauche" /></button>
          <button type="button" class="btn btn-neutre" (click)="jour.set(horloge.maintenant())">Aujourd'hui</button>
          <button type="button" class="btn btn-neutre" (click)="decaler(1)" [attr.aria-label]="vue() === 'jour' ? 'Jour suivant' : 'Semaine suivante'"><app-icone nom="droite" /></button>
        </div>
      </div>

      @if (vue() === 'jour') {
        <h2>{{ jour() | dateFr: 'jour' }} {{ estAujourdhui(jour()) ? "(aujourd'hui)" : '' }}</h2>
        @if (duJour().length === 0) { <p class="vide">Aucun rendez-vous ce jour.</p> }
        <ul class="liste-nue pile-petite">
          @for (r of duJour(); track r.id) { <ng-container *ngTemplateOutlet="ligne; context: { $implicit: r }" /> }
        </ul>
      } @else {
        <div class="semaine">
          @for (j of laSemaine(); track j.jour) {
            <section class="jour" [class.aujourdhui]="estAujourdhui(j.jour)" [attr.aria-label]="j.jour | dateFr: 'jour'">
              <h3>{{ j.jour | dateFr: 'jour' }}</h3>
              @if (j.rdvs.length === 0) { <p class="petit discret">Libre</p> }
              <ul class="liste-nue pile-petite">
                @for (r of j.rdvs; track r.id) {
                  <li class="carte rdv-court">
                    <span class="gras">{{ r.date | dateFr: 'heure' }}</span> {{ crm.nomFiche(r.ficheId) }}
                    <span class="petit">{{ r.objet }}</span>
                    <app-statut-rdv [statut]="r.statut" />
                  </li>
                }
              </ul>
            </section>
          }
        </div>
      }

      <p class="aide"><app-icone nom="cloche" [taille]="14" /> Un rappel part la veille de chaque rendez-vous (notification et WhatsApp simulé), selon l'horloge de la démo.</p>
    </div>

    <ng-template #ligne let-r>
      <li class="carte rdv">
        <div class="pile-petite">
          <div class="rangee"><span class="gras">{{ r.date | dateFr: 'heure' }}</span><a [routerLink]="['/espace-pro/clients', r.ficheId]">{{ crm.nomFiche(r.ficheId) }}</a><app-statut-rdv [statut]="r.statut" />
            @if (r.rappelEnvoye && r.statut === 'prevu') { <span class="pastille ton-gris"><app-icone nom="cloche" [taille]="14" />Rappel envoyé</span> }</div>
          <div>{{ r.objet }}</div>
          <div class="petit discret">{{ r.lieu }}{{ r.demandeId ? ' · depuis une demande marketplace' : '' }}</div>
        </div>
        @if (r.statut === 'prevu') {
          <div class="rangee">
            <button type="button" class="btn" (click)="terminer(r)">Marquer terminé</button>
            <button type="button" class="btn btn-danger" (click)="annuler(r)">Annuler</button>
          </div>
        }
      </li>
    </ng-template>
  `,
  styles: `.rdv { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
    .semaine { display: grid; gap: 8px; grid-template-columns: 1fr; }
    @media (min-width: 1000px) { .semaine { grid-template-columns: repeat(7, 1fr); } }
    .rdv .pile-petite > * + * { margin-top: 3px; }
    .jour { border: 1px solid var(--bordure); border-radius: var(--rayon-bloc); padding: 10px; min-height: 80px; }
    .jour h3 { font-size: .875rem; text-transform: capitalize; }
    .aujourdhui { border-color: var(--vert); box-shadow: inset 0 0 0 1px var(--vert); background: var(--vert-clair); }
    .rdv-court { display: flex; flex-direction: column; gap: 2px; padding: 8px; border-radius: var(--rayon); font-size: .875rem; }`,
})
export class PlanningPage implements OnInit {
  protected readonly crm = inject(Crm);
  protected readonly horloge = inject(Horloge);
  private readonly retours = inject(Retours);
  readonly client = input<string>();
  protected readonly vue = signal<'jour' | 'semaine'>('jour');
  protected readonly jour = signal(this.horloge.maintenant());
  protected readonly formOuvert = signal(false);
  protected readonly erreur = signal('');
  protected n = { ficheId: '', date: '', objet: '', lieu: '' };

  protected readonly duJour = computed(() => rdvDuJour(this.crm.rendezVous(), this.jour()));
  protected readonly laSemaine = computed(() => semaine(this.crm.rendezVous(), this.jour()));

  ngOnInit(): void {
    this.n.date = ajouterJours(this.horloge.maintenant(), 1).slice(0, 10) + 'T09:00';
    if (this.client()) {
      this.n.ficheId = this.client()!;
      this.formOuvert.set(true);
    }
  }

  protected estAujourdhui(j: string): boolean {
    return jourDe(j) === jourDe(this.horloge.maintenant());
  }

  protected decaler(sens: number): void {
    this.jour.set(ajouterJours(this.jour(), sens * (this.vue() === 'jour' ? 1 : 7)));
  }

  protected ajouter(): void {
    const err = this.crm.ajouterRdv(this.n);
    this.erreur.set(err ?? '');
    if (err) return;
    this.retours.afficher('Rendez-vous ajouté.');
    this.jour.set(this.n.date);
    this.vue.set('jour');
    this.formOuvert.set(false);
    this.n = { ficheId: '', date: this.n.date, objet: '', lieu: '' };
  }

  protected async terminer(r: RendezVous): Promise<void> {
    const ok = await this.retours.confirmer({
      titre: 'Marquer ce rendez-vous terminé ?',
      message: r.demandeId ? 'La prestation sera déclarée réalisée sur la marketplace : le client pourra la confirmer et laisser un avis.' : 'Le rendez-vous passera dans l\'historique du client.',
      confirmer: 'Marquer terminé',
    });
    if (!ok) return;
    const err = this.crm.terminerRdv(r.id);
    this.retours.afficher(err ?? (r.demandeId ? 'Rendez-vous terminé. La marketplace a été informée.' : 'Rendez-vous terminé.'), err ? 'erreur' : 'succes');
  }

  protected async annuler(r: RendezVous): Promise<void> {
    const ok = await this.retours.confirmer({
      titre: 'Annuler ce rendez-vous ?',
      message: r.demandeId ? 'La prestation sera aussi annulée sur la marketplace et le client prévenu.' : 'Cette action est définitive.',
      confirmer: 'Annuler le rendez-vous',
      annuler: 'Garder',
      danger: true,
    });
    if (!ok) return;
    const err = this.crm.annulerRdv(r.id);
    this.retours.afficher(err ?? 'Rendez-vous annulé.', err ? 'erreur' : 'succes');
  }
}
