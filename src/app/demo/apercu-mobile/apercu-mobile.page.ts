import { ChangeDetectionStrategy, Component, inject, OnDestroy, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Icone } from '../../socle/ui/icone.component';

type Etape = 'navigateur' | 'invite' | 'accueil' | 'lancement' | 'appli';

const ETAPES: { code: Etape; libelle: string }[] = [
  { code: 'navigateur', libelle: 'Dans le navigateur' },
  { code: 'invite', libelle: 'Proposition d\'installation' },
  { code: 'accueil', libelle: 'Écran d\'accueil' },
  { code: 'appli', libelle: 'Application ouverte' },
];

/**
 * Aperçu de la version mobile installable (PWA du cahier des charges). La maquette n'a pas de service worker
 * (un ancien cache fausserait la démo) : l'installation est simulée, l'application affichée est la vraie maquette.
 */
@Component({
  selector: 'app-apercu-mobile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icone],
  template: `
    <div class="conteneur disposition">
      <div class="pile texte">
        <h1>Aperçu de la version mobile</h1>
        <p>Servisûr est prévue comme une application web installable (PWA) : on l'ouvre dans le navigateur du téléphone, puis on l'ajoute à l'écran d'accueil, sans passer par un magasin d'applications.</p>
        <p>Le téléphone ci-contre affiche la vraie maquette, à 360 pixels de large. Elle partage l'état de cette page : le rôle choisi dans la barre de démo s'y applique aussi.</p>
        <ol class="etapes" aria-label="Étapes de l'installation simulée">
          @for (e of etapes; track e.code; let i = $index) {
            <li><button type="button" class="btn btn-neutre" [attr.aria-pressed]="etape() === e.code || (e.code === 'appli' && etape() === 'lancement')" (click)="aller(e.code)">{{ i + 1 }}. {{ e.libelle }}</button></li>
          }
        </ol>
        <div class="encart encart-bleu pile-petite">
          <p class="gras">Ce qui est simulé</p>
          <p>L'invite d'installation, l'écran d'accueil et l'écran de lancement. La maquette n'enregistre pas de service worker : elle ne fonctionne pas hors ligne et ne garde pas d'ancienne version en cache.</p>
          <p>Le manifeste et les icônes sont en place : sur Android, Chrome peut ajouter la maquette à l'écran d'accueil depuis son menu.</p>
        </div>
      </div>

      <div class="telephone" data-test="telephone">
        <div class="ecran">
          @switch (etape()) {
            @case ('accueil') {
              <div class="accueil">
                <p class="heure">09:41</p>
                <button type="button" class="appli-icone" (click)="lancer()" data-test="icone-servisur">
                  <img src="images/icone-192.png" alt="" width="64" height="64" />
                  <span>Servisûr</span>
                </button>
                <p class="consigne">Touchez l'icône pour ouvrir l'application.</p>
              </div>
            }
            @case ('lancement') {
              <div class="lancement" role="status">
                <img src="images/icone-192.png" alt="" width="96" height="96" />
                <p>Servisûr</p>
              </div>
            }
            @default {
              @if (etape() !== 'appli') {
                <div class="barre-adresse" aria-hidden="true"><app-icone nom="bouclier" [taille]="14" /><span>servi-sur.github.io/servis-r-maquette</span></div>
              }
              <iframe [src]="adresse" title="La maquette Servisûr sur un écran de téléphone" [class.plein]="etape() === 'appli'"></iframe>
              @if (etape() === 'invite') {
                <div class="voile">
                  <div class="feuille" role="dialog" aria-labelledby="t-installer">
                    <div class="rangee"><img src="images/icone-192.png" alt="" width="44" height="44" />
                      <div><p class="gras" id="t-installer">Installer Servisûr ?</p><p class="petit">servi-sur.github.io</p></div></div>
                    <p class="petit">L'application s'ouvrira depuis votre écran d'accueil, en plein écran.</p>
                    <div class="rangee fin">
                      <button type="button" class="btn btn-neutre" (click)="aller('navigateur')">Annuler</button>
                      <button type="button" class="btn btn-primaire" (click)="aller('accueil')" data-test="installer">Installer</button>
                    </div>
                  </div>
                </div>
              }
            }
          }
        </div>
        @if (etape() === 'navigateur') {
          <button type="button" class="btn btn-primaire btn-bloc sous-telephone" (click)="aller('invite')" data-test="proposer-installation">Simuler « Ajouter à l'écran d'accueil »</button>
        }
      </div>
    </div>
  `,
  styles: `
    .disposition { display: grid; gap: 24px; align-items: start; }
    @media (min-width: 960px) { .disposition { grid-template-columns: 1fr 400px; } }
    .etapes { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }
    .etapes [aria-pressed='true'] { background: var(--vert); color: #fff; border-color: var(--vert); }
    .telephone { width: min(100%, 384px); margin: 0 auto; }
    .ecran { position: relative; height: 680px; border: 12px solid #1b2420; border-radius: 34px; overflow: hidden; background: #fff; display: flex; flex-direction: column; }
    .barre-adresse { display: flex; gap: 6px; align-items: center; padding: 8px 12px; background: #f1f3f2; font-size: .8rem; color: var(--gris); border-bottom: 1px solid var(--bordure); }
    iframe { flex: 1; width: 100%; border: 0; }
    .voile { position: absolute; inset: 0; background: rgba(0,0,0,.35); display: flex; align-items: flex-end; }
    .feuille { background: #fff; width: 100%; padding: 16px; border-radius: 16px 16px 0 0; display: grid; gap: 8px; }
    .feuille p { margin: 0; }
    .fin { justify-content: flex-end; }
    .accueil { flex: 1; background: linear-gradient(#cfe1d7, #edf4f0); padding: 24px; display: flex; flex-direction: column; align-items: flex-start; gap: 16px; }
    .heure { margin: 0; font-weight: 700; font-size: 1.6rem; color: var(--texte); align-self: center; }
    .appli-icone { display: grid; justify-items: center; gap: 4px; background: none; border: 0; cursor: pointer; font: inherit; color: var(--texte); min-height: 44px; padding: 4px; border-radius: 12px; }
    .appli-icone:focus-visible { outline: 3px solid var(--ocre); }
    .consigne { margin-top: auto; align-self: center; font-size: .85rem; color: var(--gris); }
    .lancement { flex: 1; display: grid; place-content: center; justify-items: center; background: #fff; }
    .lancement p { font-weight: 700; color: var(--vert); font-size: 1.3rem; }
    .sous-telephone { margin-top: 12px; }
  `,
})
export class ApercuMobilePage implements OnDestroy {
  protected readonly etapes = ETAPES;
  protected readonly etape = signal<Etape>('navigateur');
  // Même page, même origine : le paramètre « cadre » réduit la barre de démo à sa mention obligatoire.
  protected readonly adresse: SafeResourceUrl = inject(DomSanitizer).bypassSecurityTrustResourceUrl('./?cadre=mobile#/');
  private minuterie?: ReturnType<typeof setTimeout>;

  protected aller(e: Etape): void {
    clearTimeout(this.minuterie);
    if (e === 'appli') {
      this.lancer();
      return;
    }
    this.etape.set(e);
  }

  protected lancer(): void {
    this.etape.set('lancement');
    this.minuterie = setTimeout(() => this.etape.set('appli'), 1200);
  }

  ngOnDestroy(): void {
    clearTimeout(this.minuterie);
  }
}
