import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MarqueurPlan, PlanKinshasa } from '../../socle/ui/plan-kinshasa.component';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { Horloge } from '../../socle/horloge.service';
import { Avatar } from '../../socle/ui/avatar.component';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe, MontantPipe } from '../../socle/ui/pipes';
import { formatAnciennete } from '../../socle/temps';
import { libelleMetier } from '../modeles';
import { AvisService } from '../services/avis.service';
import { Messagerie } from '../services/messagerie.service';
import { Profils } from '../services/profils.service';
import { Illustration } from '../ui/illustration.component';
import { BadgeVerification, Etoiles, ReputationComponent } from '../ui/reperes.component';
import { Signaler } from '../ui/signaler.component';

/** Fiche publique d'un professionnel (FP2, FP3, FP12). */
@Component({
  selector: 'app-fiche-pro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Avatar, Icone, DateFrPipe, MontantPipe, Illustration, BadgeVerification, ReputationComponent, Etoiles, Signaler, PlanKinshasa],
  template: `
    <div class="conteneur pile">
      <p class="fil"><a routerLink="/recherche" [queryParams]="{ metier: vue()?.profil?.metiers?.[0] }">Retour aux résultats</a></p>
      @if (vue(); as v) {
        @if (!v.visible) {
          <div class="encart encart-rouge" role="alert"><p style="margin:0">Ce profil n'est plus disponible.</p></div>
        } @else {
          <section class="carte entete" aria-labelledby="t-nom">
            <app-avatar [nom]="v.compte.nom" [taille]="56" />
            <div class="pile-petite">
              <div class="rangee"><h1 id="t-nom" style="margin:0">{{ v.compte.nom }}</h1><app-badge-verification [verifie]="v.verifie" /></div>
              <p style="margin:0">{{ metiers() }} · {{ v.profil.commune }}</p>
              <app-reputation [r]="v.reputation" />
              <p class="petit discret" style="margin:0">{{ anciennete() }}</p>
            </div>
            <div class="actions pile-petite">
              @if (peutDemander() || !comptes.courant()) {
                <a class="btn btn-primaire btn-bloc" [routerLink]="['/contacter', v.profil.compteId]" data-test="contacter"><app-icone nom="message" />Contacter</a>
                @if (peutDemander()) {
                  <a class="btn btn-bloc" [routerLink]="['/demande', v.profil.compteId]" data-test="envoyer-une-demande">Envoyer une demande</a>
                } @else {
                  <a class="btn btn-bloc" routerLink="/compte/connexion" [queryParams]="{ retour: '/demande/' + v.profil.compteId }" data-test="envoyer-une-demande">Envoyer une demande</a>
                }
                <p class="aide" style="margin-bottom:0">Discuter d'abord est conseillé, pas obligatoire.</p>
              }
              <p class="petit discret" style="margin:4px 0 0"><app-icone nom="telephone" [taille]="14" />
                @if (relanceAutorisee()) { Accepte d'être relancé sur WhatsApp avant d'accepter une demande. } @else { Numéro visible après acceptation de votre demande. }</p>
            </div>
          </section>

          @if (!v.verifie) {
            <div class="encart encart-ocre" role="note">
              <p class="gras" style="margin:0">Professionnel non vérifié</p>
              <p class="petit" style="margin:0">
                Son identité et ses qualifications n'ont pas encore été contrôlées par Servisûr.
                Soyez prudent et ne versez aucun acompte.
              </p>
            </div>
          }

          <div class="grille grille-2 en-haut">
            <section class="carte pile-petite" aria-labelledby="t-desc">
              <h2 id="t-desc">Présentation</h2>
              <p>{{ v.profil.description || 'Pas encore de description.' }}</p>
              <h3>Zone d'intervention</h3>
              <p>{{ v.profil.commune }}{{ v.profil.zones.length ? ', ' + v.profil.zones.join(', ') : '' }}</p>
              <app-plan-kinshasa [centre]="v.profil.commune" [marqueurs]="marqueurZone()" [titre]="'Commune et zones de ' + v.compte.nom + ' sur le plan schématique'" />
              <h3>Disponibilités</h3>
              <p>{{ v.profil.disponibilites || 'Non précisées.' }}</p>
            </section>
            <section class="carte" aria-labelledby="t-tarifs">
              <h2 id="t-tarifs">Tarifs indicatifs</h2>
              @if (v.profil.tarifs.length) {
                <div class="tableau-conteneur"><table class="tableau" role="table">
                  <caption class="visuellement-cache">Tarifs indicatifs</caption>
                  <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Prestation</th><th role="columnheader" scope="col" class="droite">Prix</th></tr></thead>
                  <tbody role="rowgroup">
                    @for (t of v.profil.tarifs; track $index) {
                      <tr role="row"><td role="cell" data-nom="Prestation">{{ t.libelle }}</td><td role="cell" data-nom="Prix" class="droite nombre">{{ t.montant | montant: t.devise }}</td></tr>
                    }
                  </tbody>
                </table></div>
                <p class="aide">Prix donnés par le professionnel, à confirmer par un devis.</p>
              } @else { <p class="discret">Aucun tarif indiqué.</p> }
            </section>
          </div>

          <section aria-labelledby="t-real">
            <h2 id="t-real">Réalisations</h2>
            @if (v.profil.photos.length) {
              <ul class="liste-nue galerie">
                @for (p of v.profil.photos; track p) { <li><app-illustration [photo]="p" /></li> }
              </ul>
            } @else { <p class="discret">Pas encore de réalisation publiée.</p> }
          </section>

          <section class="pile-petite" aria-labelledby="t-avis">
            <h2 id="t-avis">Avis des clients ({{ avis().length }})</h2>
            <p class="aide">Seuls les clients qui ont confirmé une prestation peuvent laisser un avis. Le professionnel peut répondre, jamais modifier ni supprimer.</p>
            @if (avis().length === 0) {
              <p class="vide">Pas encore d'avis.</p>
            } @else {
              <ul class="liste-nue liste-lignes">
                @for (a of avis(); track a.id) {
                  <li class="pile-petite">
                    <div class="rangee"><app-etoiles [note]="a.note" /><span class="gras">{{ nomAuteur(a.clientCompteId) }}</span><span class="petit discret">{{ a.date | dateFr }}</span></div>
                    @if (a.commentaire) { <p style="margin:0">{{ a.commentaire }}</p> }
                    @if (a.reponse) {
                      <div class="citation petit"><span class="gras">Réponse du professionnel :</span> {{ a.reponse.texte }}</div>
                    }
                    <app-signaler [cible]="{ type: 'avis', id: a.id }" libelle="cet avis" />
                  </li>
                }
              </ul>
            }
          </section>

          <section class="carte rangee-espacee">
            <p class="petit" style="margin:0">Un problème avec ce profil ?</p>
            <app-signaler [cible]="{ type: 'profil', id: v.profil.compteId }" libelle="ce profil" />
          </section>
        }
      } @else {
        <p class="vide">Professionnel introuvable.</p>
      }
    </div>
  `,
  styles: `
    .entete { display: grid; gap: 12px; grid-template-columns: auto 1fr; align-items: start; }
    .entete .actions { grid-column: 1 / -1; }
    @media (min-width: 900px) { .entete { grid-template-columns: auto 1fr 280px; } .entete .actions { grid-column: auto; } }
    .galerie { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    @media (min-width: 720px) { .galerie { grid-template-columns: repeat(4, 1fr); } }
  `,
})
export class FicheProPage {
  private readonly profils = inject(Profils);
  private readonly avisService = inject(AvisService);
  protected readonly comptes = inject(Comptes);
  private readonly horloge = inject(Horloge);
  private readonly messagerie = inject(Messagerie);
  readonly id = input.required<string>();
  protected readonly relanceAutorisee = computed(() => this.messagerie.relanceAutorisee(this.id()));

  protected readonly vue = computed(() => this.profils.vue(this.id()));
  protected readonly avis = computed(() => this.avisService.duPro(this.id()));
  protected readonly marqueurZone = computed<MarqueurPlan[]>(() => {
    const v = this.vue();
    return v ? [{ id: v.compte.id, commune: v.profil.commune, libelle: v.compte.nom, verifie: v.verifie, lien: `/professionnels/${v.compte.id}` }] : [];
  });
  protected readonly metiers = computed(() => this.vue()?.profil.metiers.map(libelleMetier).join(', ') ?? '');
  protected readonly anciennete = computed(() => {
    const t = formatAnciennete(this.vue()!.compte.creeLe, this.horloge.maintenant());
    return t.charAt(0).toUpperCase() + t.slice(1);
  });
  protected readonly peutDemander = computed(() => {
    const c = this.comptes.courant();
    return c?.role === 'client' && c.statut === 'actif';
  });

  protected nomAuteur(id: string): string {
    const c = this.comptes.parId(id);
    if (!c || c.statut === 'supprime') return 'Ancien client';
    const [prenom, nom] = c.nom.split(' ');
    return nom ? `${prenom} ${nom[0]}.` : prenom;
  }
}
