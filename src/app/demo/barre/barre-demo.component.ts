import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Communication } from '../../socle/communication.service';
import { EtatSocleService } from '../../socle/etat-socle';
import { Horloge } from '../../socle/horloge.service';
import { Reseau } from '../../socle/reseau.service';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { Demo, RoleDemo, ROLES_DEMO } from '../demo.service';
import { Visite } from '../visite/visite.service';
import { PanneauDemo } from './panneau-demo.component';

/** Barre de démo : distincte de l'application, toujours visible, repliable. */
@Component({
  selector: 'app-barre-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icone, DateFrPipe, PanneauDemo],
  template: `
    @if (demo.modeCadre) {
      <div class="barre cadre" role="note"><span class="etiquette"><app-icone nom="info" [taille]="14" />Maquette, données fictives</span></div>
    } @else {
    <div class="barre" role="region" aria-label="Barre de démonstration">
      <div class="ligne">
        <span class="etiquette"><app-icone nom="info" [taille]="16" />Maquette, données fictives</span>
        @if (!demo.repliee()) {
          <label class="role-select">
            <span class="visuellement-cache">Rôle affiché</span>
            <select [value]="demo.roleCourant()" (change)="changerRole($any($event.target).value)" aria-label="Changer de rôle">
              @if (demo.roleCourant() === 'autre') { <option value="autre" disabled>Autre compte</option> }
              @for (r of roles; track r.code) { <option [value]="r.code">{{ r.libelle }}</option> }
            </select>
          </label>
          <div class="roles" role="group" aria-label="Changer de rôle">
            @for (r of roles; track r.code) {
              <button type="button" class="bd" [attr.aria-pressed]="demo.roleCourant() === r.code" (click)="changerRole(r.code)">{{ r.libelle }}</button>
            }
          </div>
          <button type="button" class="bd outils-mobile" (click)="outils.set(!outils())" [attr.aria-expanded]="outils()" aria-controls="outils-demo">
            <app-icone [nom]="outils() ? 'fermer' : 'engrenage'" [taille]="16" />Outils
          </button>
        }
        <button type="button" class="bd replier" (click)="demo.basculerRepli()" [attr.aria-expanded]="!demo.repliee()"
          [attr.aria-label]="demo.repliee() ? 'Déplier la barre de démo' : 'Replier la barre de démo'">
          <app-icone [nom]="demo.repliee() ? 'bas' : 'haut'" [taille]="16" /><span class="txt-replier">{{ demo.repliee() ? 'Déplier' : 'Replier' }}</span>
        </button>
      </div>

      @if (!demo.repliee()) {
        <div id="outils-demo" class="ligne outils" [class.ouverts]="outils()">
          <div class="groupe" role="group" aria-label="Horloge simulée">
            <span class="horloge" aria-live="polite"><app-icone nom="horloge" [taille]="16" />{{ horloge.maintenant() | dateFr: 'jour' }}, {{ horloge.maintenant() | dateFr: 'heure' }}</span>
            <button type="button" class="bd" (click)="plusUnJour()">+1 jour</button>
            <button type="button" class="bd" (click)="allerAuRdv()" [disabled]="!demo.prochainRdv()"
              [attr.title]="demo.prochainRdv() ? 'Juste après : ' + demo.prochainRdv()!.libelle : 'Aucun rendez-vous à venir'">Date du rendez-vous</button>
          </div>
          <div class="groupe">
            <button type="button" class="bd" [class.coupe]="!reseau.enLigne()" [attr.aria-pressed]="!reseau.enLigne()" (click)="basculerReseau()" data-test="bouton-reseau">
              <app-icone [nom]="reseau.enLigne() ? 'reseau' : 'reseauCoupe'" [taille]="16" />{{ reseau.enLigne() ? 'Réseau : actif' : 'Réseau : coupé' }}
              @if (reseau.fileAttente().length) { <span class="pastille-bd">{{ reseau.fileAttente().length }} en attente</span> }
            </button>
          </div>
          <div class="groupe">
            <button type="button" class="bd" [attr.aria-pressed]="demo.panneau() === 'envoi'" (click)="ouvrir('envoi')"><app-icone nom="enveloppe" [taille]="16" />Boîte d'envoi <span class="pastille-bd">{{ com.boiteEnvoi().length }}</span></button>
            <button type="button" class="bd" [attr.aria-pressed]="demo.panneau() === 'journal'" (click)="ouvrir('journal')" data-test="bouton-journal"><app-icone nom="journal" [taille]="16" />Journal <span class="pastille-bd">{{ nbJournal() }}</span></button>
          </div>
          <div class="groupe">
            <button type="button" class="bd fort" (click)="visite.demarrer()" [disabled]="visite.active()" data-test="demarrer-visite"><app-icone nom="play" [taille]="16" />Visite guidée</button>
            <a class="bd" routerLink="/couverture"><app-icone nom="liste" [taille]="16" />Couverture</a>
            <a class="bd" routerLink="/composants"><app-icone nom="crayon" [taille]="16" />Composants</a>
            <a class="bd" routerLink="/apercu-mobile"><app-icone nom="telephone" [taille]="16" />Aperçu mobile</a>
            <button type="button" class="bd" (click)="reinitialiser()"><app-icone nom="remonter" [taille]="16" />Réinitialiser</button>
          </div>
        </div>
      }
    </div>
    }
    @if (demo.panneau() && !demo.modeCadre) { <app-panneau-demo /> }
  `,
  styles: `
    :host { display: block; position: sticky; top: 0; z-index: 40; }
    .barre.cadre { padding: 3px 10px; font-size: .75rem; }
    .barre { background: var(--demo); color: #f1f3f2; font-size: .875rem; border-bottom: 3px solid var(--ocre); }
    .ligne { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; padding: 4px 10px; }
    .etiquette { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; color: #ffd9a3; white-space: nowrap; }
    .bd { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 4px 10px; border-radius: 6px; border: 1px solid #5b6468;
      background: #2f3539; color: #f1f3f2; font: inherit; cursor: pointer; text-decoration: none; white-space: nowrap; }
    .bd:hover { background: #3c4449; }
    .bd[aria-pressed='true'] { background: #f1f3f2; color: var(--demo); border-color: #f1f3f2; font-weight: 700; }
    .bd[disabled] { opacity: .5; cursor: not-allowed; }
    .bd.coupe { background: #7a1f17; border-color: #ff9c90; }
    .bd.fort { border-color: var(--ocre); }
    .pastille-bd { background: #4a5357; border-radius: 999px; padding: 0 7px; font-size: .75rem; }
    .bd[aria-pressed='true'] .pastille-bd { background: #d9dddb; }
    .horloge { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; }
    .groupe { display: inline-flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .replier { margin-left: auto; min-width: 44px; }
    .role-select select { min-height: 44px; background: #2f3539; color: #fff; border: 1px solid #78828a; border-radius: 6px; padding: 4px 8px; font: inherit; }
    .roles { display: none; gap: 4px; }
    .outils { display: none; border-top: 1px solid #3c4449; }
    .outils.ouverts { display: flex; }
    @media (max-width: 719px) { .txt-replier { display: none; } }
    @media (min-width: 720px) { .outils-mobile { display: none; } .outils { display: flex; } }
    @media (min-width: 1200px) { .role-select { display: none; } .roles { display: inline-flex; } }
    select:focus-visible, .bd:focus-visible { outline: 3px solid var(--ocre); outline-offset: 1px; }
  `,
})
export class BarreDemo {
  protected readonly demo = inject(Demo);
  protected readonly horloge = inject(Horloge);
  protected readonly reseau = inject(Reseau);
  protected readonly com = inject(Communication);
  protected readonly visite = inject(Visite);
  private readonly socle = inject(EtatSocleService);
  private readonly retours = inject(Retours);
  private readonly router = inject(Router);
  protected readonly roles = ROLES_DEMO;
  protected readonly outils = signal(false);
  protected readonly nbJournal = computed(() => this.socle.etat().journal.length);

  protected changerRole(r: RoleDemo): void {
    this.demo.changerRole(r);
  }

  protected plusUnJour(): void {
    this.horloge.avancerJours(1);
    this.retours.afficher('Horloge avancée d\'un jour.', 'info', 3000);
  }

  protected allerAuRdv(): void {
    const r = this.demo.prochainRdv();
    if (this.demo.allerAuRdv() && r) this.retours.afficher(`Horloge placée juste après : ${r.libelle}.`, 'info', 4000);
  }

  protected basculerReseau(): void {
    if (this.reseau.enLigne()) {
      this.reseau.couper();
      this.retours.afficher('Réseau coupé (simulation). Les saisies sont gardées, les envois attendent.', 'attente');
    } else {
      const n = this.reseau.retablir();
      this.retours.afficher(n ? `Réseau rétabli : ${n} action${n > 1 ? 's' : ''} envoyée${n > 1 ? 's' : ''}, une seule fois.` : 'Réseau rétabli.', 'succes');
    }
  }

  protected ouvrir(p: 'envoi' | 'journal'): void {
    this.demo.panneau.set(this.demo.panneau() === p ? null : p);
  }

  protected async reinitialiser(): Promise<void> {
    const ok = await this.retours.confirmer({
      titre: 'Réinitialiser la démo ?',
      message: 'Toutes les actions faites depuis l\'ouverture seront effacées et le jeu de démo rechargé.',
      confirmer: 'Réinitialiser',
      danger: true,
    });
    if (!ok) return;
    this.visite.arreterSansRestaurer();
    this.demo.reinitialiser();
    this.router.navigateByUrl('/');
    this.retours.afficher('Démo réinitialisée.');
  }
}
