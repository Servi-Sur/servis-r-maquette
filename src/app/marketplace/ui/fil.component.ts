import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe } from '../../socle/ui/pipes';
import { Acteur, Conversation, EtapeConversation, MessageConversation } from '../modeles';
import { estLu, texteEtape } from '../regles/messagerie';
import { ChargeMessage } from '../services/messagerie.service';
import { Photo } from './photo.component';

interface Ligne {
  cle: string;
  message: MessageConversation | null;
  attente: ChargeMessage | null;
  mien: boolean;
  lu: boolean;
}

/**
 * Fil d'une conversation : messages, étapes (style distinct, un appui ouvre l'élément) et messages
 * en attente du réseau. Vu par le client, le professionnel, ou l'administrateur (cote = null, lecture seule).
 */
@Component({
  selector: 'app-fil',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icone, DateFrPipe, Photo],
  template: `
    @if (lignes().length === 0) {
      <div class="vide-fil" data-test="fil-vide">
        <app-icone nom="message" [taille]="32" />
        <p class="gras">Pas encore de message</p>
        <p class="petit">{{ texteVide() }}</p>
      </div>
    } @else {
      <ol class="fil liste-nue" aria-label="Messages" data-test="fil">
        @for (l of lignes(); track l.cle) {
          @if (l.message?.etape; as e) {
            <li class="etape" data-test="etape">
              @if (lien(e); as url) {
                <a [routerLink]="url.chemin" [queryParams]="url.params"><app-icone nom="document" [taille]="16" />{{ texte(e) }}</a>
              } @else {
                <span><app-icone nom="document" [taille]="16" />{{ texte(e) }}</span>
              }
              <span class="petit discret">{{ l.message!.date | dateFr: 'dateHeure' }}</span>
            </li>
          } @else {
            <li class="bulle" [class.mienne]="l.mien" [class.attente]="!!l.attente" data-test="message">
              @if (!cote()) { <p class="auteur petit gras">{{ l.message?.auteur === 'pro' ? nomPro() : nomClient() }}</p> }
              @if (photosDe(l).length) {
                <ul class="liste-nue photos" [class.une]="photosDe(l).length === 1">
                  @for (p of photosDe(l); track p.id) { <li><app-photo [photo]="p" /></li> }
                </ul>
              }
              @if (texteDe(l)) { <p class="texte">{{ texteDe(l) }}</p> }
              <p class="meta">
                @if (l.attente) {
                  <app-icone nom="sablier" [taille]="12" /><span data-test="etat-message">En attente de réseau</span>
                } @else {
                  {{ l.message!.date | dateFr: 'heure' }}
                  @if (l.mien) { · <app-icone [nom]="l.lu ? 'oeil' : 'check'" [taille]="12" /><span data-test="etat-message">{{ l.lu ? 'Lu' : 'Envoyé' }}</span> }
                }
              </p>
            </li>
          }
        }
      </ol>
    }
  `,
  styles: `
    .fil { display: flex; flex-direction: column; gap: 8px; }
    .bulle { align-self: flex-start; max-width: min(85%, 520px); background: #fff; border: 1px solid var(--bordure); border-radius: 12px 12px 12px 2px; padding: 8px 10px; }
    .bulle.mienne { align-self: flex-end; background: var(--vert-clair); border-color: var(--vert-moyen); border-radius: 12px 12px 2px 12px; }
    .bulle.attente { border-style: dashed; }
    .texte { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
    .auteur { margin: 0 0 2px; }
    .meta { margin: 4px 0 0; font-size: .75rem; color: var(--gris); display: flex; gap: 4px; align-items: center; justify-content: flex-end; }
    .photos { display: grid; grid-template-columns: repeat(2, minmax(0, 140px)); gap: 6px; margin-bottom: 4px; }
    .photos.une { grid-template-columns: minmax(0, 240px); }
    .etape { align-self: center; text-align: center; display: grid; gap: 2px; max-width: 92%; }
    .etape a, .etape > span:first-child { display: inline-flex; gap: 6px; align-items: center; justify-content: center; min-height: var(--h-lien); padding: 4px 14px;
      border-radius: 999px; background: var(--ocre-clair); color: var(--texte); font-weight: 500; font-size: .875rem; text-decoration: none; transition: background-color .15s; }
    @media (hover: hover) { .etape a:hover { background: #f7e2c0; } }
    .vide-fil { text-align: center; padding: 24px 12px; color: var(--gris); }
    .vide-fil p { margin: 4px 0; }
  `,
})
export class Fil {
  readonly conversation = input<Conversation | undefined>(undefined);
  /** Côté de la personne qui lit ; null pour l'administrateur (lecture seule, sans liens). */
  readonly cote = input<Acteur | null>(null);
  readonly enAttente = input<ChargeMessage[]>([]);
  readonly nomClient = input('Client');
  readonly nomPro = input('Professionnel');
  readonly texteVide = input('Présentez votre besoin. Vous pouvez joindre des photos du problème.');

  protected readonly lignes = computed<Ligne[]>(() => {
    const c = this.conversation();
    const cote = this.cote();
    const messages: Ligne[] = (c?.messages ?? []).map((m, i) => ({
      cle: m.id, message: m, attente: null, mien: !!cote && m.auteur === cote, lu: !!c && estLu(c, i),
    }));
    const attente: Ligne[] = this.enAttente()
      .filter((a) => !c?.messages.some((m) => m.cle === a.cle))
      .map((a) => ({ cle: `attente-${a.cle}`, message: null, attente: a, mien: a.auteur === cote, lu: false }));
    return [...messages, ...attente];
  });

  protected texte(e: EtapeConversation): string {
    return texteEtape(e);
  }

  protected photosDe(l: Ligne) {
    return l.message?.photos ?? l.attente?.photos ?? [];
  }

  protected texteDe(l: Ligne): string {
    return l.message?.texte ?? l.attente?.texte ?? '';
  }

  /** Un appui sur une étape ouvre la demande ou le devis, côté client ou côté professionnel. */
  protected lien(e: EtapeConversation): { chemin: string; params?: Record<string, string> } | null {
    const cote = this.cote();
    if (!cote) return null;
    if (e.cible.type === 'demande') return { chemin: cote === 'client' ? `/mes-demandes/${e.cible.id}` : `/espace-pro/demandes/${e.cible.id}` };
    return cote === 'client' ? { chemin: '/mes-documents', params: { devis: e.cible.id } } : { chemin: `/espace-pro/devis/${e.cible.id}` };
  }
}
