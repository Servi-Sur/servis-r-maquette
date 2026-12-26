import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Comptes } from '../../socle/comptes.service';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Icone } from '../../socle/ui/icone.component';
import { DateFrPipe, MontantPipe, TelephonePipe } from '../../socle/ui/pipes';
import { Devise, LigneDocument } from '../../socle/evenements';
import { totalLignes } from '../regles/documents';
import { Crm } from '../services/crm.service';

interface Vue {
  titre: string;
  numero: string;
  date: string;
  objet: string;
  lignes: LigneDocument[];
  devise: Devise;
  total: number;
  emetteur: { nom: string; telephone: string; commune: string; immatriculation?: string };
  client: { nom: string; telephone: string; commune: string };
  mention: string;
}

/** Aperçu imprimable (feuille de style d'impression) : « Enregistrer en PDF » depuis le navigateur. */
@Component({
  selector: 'app-apercu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AccesRefuse, Icone, DateFrPipe, MontantPipe, TelephonePipe],
  template: `
    @if (refuse()) {
      <app-acces-refuse message="Ce document appartient à un autre professionnel." retour="/espace-pro/devis" />
    } @else if (v(); as v) {
      <div class="pile">
        <div class="rangee non-imprime">
          <a class="btn btn-neutre" [routerLink]="retour()"><app-icone nom="gauche" />Retour</a>
          <button type="button" class="btn btn-primaire" (click)="imprimer()"><app-icone nom="imprimer" />Imprimer ou enregistrer en PDF</button>
        </div>
        <p class="aide non-imprime">Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF ». Seul le document est imprimé.</p>
        <article class="carte document-imprimable feuille" aria-label="Document">
          <header class="doc-tete">
            <div>
              <img src="images/logo.svg" alt="Servisûr" class="logo" width="120" height="36" />
              <p class="petit discret">Document établi avec Servisûr Pro</p>
            </div>
            <div class="droite">
              <h1>{{ v.titre }}</h1>
              <p class="gras">N° {{ v.numero }}</p>
              <p>Date : {{ v.date | dateFr: 'court' }}</p>
            </div>
          </header>
          <div class="parties">
            <div><p class="petit discret">Émetteur</p><p class="gras">{{ v.emetteur.nom }}</p><p>{{ v.emetteur.telephone | telephone }}</p><p>{{ v.emetteur.commune }}, Kinshasa</p>
              @if (v.emetteur.immatriculation) { <p>Immatriculation : {{ v.emetteur.immatriculation }}</p> }</div>
            <div><p class="petit discret">Client</p><p class="gras">{{ v.client.nom }}</p><p>{{ v.client.telephone | telephone }}</p><p>{{ v.client.commune }}, Kinshasa</p></div>
          </div>
          <p><span class="gras">Objet :</span> {{ v.objet }}</p>
          <table class="tableau">
            <thead><tr><th>Désignation</th><th class="droite">Qté</th><th class="droite">Prix unitaire</th><th class="droite">Montant</th></tr></thead>
            <tbody>
              @for (l of v.lignes; track $index) {
                <tr><td>{{ l.libelle }}</td><td class="droite">{{ l.quantite }}</td><td class="droite nombre">{{ l.prixUnitaire | montant: v.devise }}</td><td class="droite nombre">{{ l.quantite * l.prixUnitaire | montant: v.devise }}</td></tr>
              }
            </tbody>
            <tfoot><tr><th colspan="3" class="droite">Total ({{ v.devise === 'USD' ? 'dollars US' : 'francs congolais' }})</th><th class="droite nombre">{{ v.total | montant: v.devise }}</th></tr></tfoot>
          </table>
          <p class="petit">{{ v.mention }}</p>
          <p class="petit discret">Maquette : document fictif, sans valeur.</p>
        </article>
      </div>
    }
  `,
  styles: `.feuille { max-width: 800px; margin: 0 auto; padding: 32px; }
    .doc-tete { display: flex; justify-content: space-between; gap: 16px; border-bottom: 2px solid var(--vert); padding-bottom: 12px; margin-bottom: 16px; }
    .doc-tete p, .parties p { margin: 0; }
    .doc-tete h1 { margin: 0; color: var(--vert); }
    .droite { text-align: right; }
    .logo { height: 36px; width: auto; }
    .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }`,
})
export class ApercuPage {
  private readonly crm = inject(Crm);
  private readonly comptes = inject(Comptes);
  readonly type = input.required<string>();
  readonly id = input.required<string>();

  private readonly acces = computed(() => (this.type() === 'facture' ? this.crm.uneFacture(this.id()) : this.crm.unDevis(this.id())));
  protected readonly refuse = computed(() => this.acces().statut === 'refuse');
  protected readonly retour = computed(() => `/espace-pro/${this.type() === 'facture' ? 'factures' : 'devis'}/${this.id()}`);
  protected readonly v = computed<Vue | null>(() => {
    const a = this.acces();
    if (a.statut !== 'ok') return null;
    if (this.type() === 'facture' && 'emiseLe' in a.valeur) {
      const f = a.valeur;
      return { titre: 'Facture', numero: f.numero, date: f.emiseLe, objet: f.objet, lignes: f.lignes, devise: f.devise, total: f.total, emetteur: f.emetteur, client: f.client, mention: f.encaisseLe ? 'Facture acquittée.' : 'Paiement directement au professionnel.' };
    }
    const d = a.valeur as ReturnType<Crm['devis']>[number];
    const pro = this.comptes.parId(d.proCompteId);
    const fiche = this.crm.etat().fiches.find((x) => x.id === d.ficheId);
    return {
      titre: 'Devis', numero: d.numero, date: d.envoyeLe ?? d.creeLe, objet: d.objet, lignes: d.lignes, devise: d.devise, total: totalLignes(d.lignes),
      emetteur: { nom: pro?.nom ?? '', telephone: pro?.telephone ?? '', commune: pro?.commune ?? '', immatriculation: this.crm.parametres().immatriculation },
      client: { nom: fiche?.nom ?? '', telephone: fiche?.telephone ?? '', commune: fiche?.commune ?? '' },
      mention: 'Devis valable 30 jours. Bon pour accord : date et signature du client.',
    };
  });

  protected imprimer(): void {
    window.print();
  }
}
