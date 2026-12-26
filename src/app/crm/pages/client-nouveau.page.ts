import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Brouillons } from '../../socle/brouillons.service';
import { COMMUNES, Commune } from '../../socle/referentiel/communes';
import { Reseau } from '../../socle/reseau.service';
import { Retours } from '../../socle/ui/retours.service';
import { Crm } from '../services/crm.service';

interface Saisie {
  nom: string;
  telephone: string;
  commune: string;
  accord: boolean;
  cle: string;
}
const CLE = 'crm:nouveau-client';

/** R9 : ajout d'un client hors plateforme, nom, téléphone et commune seulement, avec attestation d'accord. */
@Component({
  selector: 'app-client-nouveau',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="pile conteneur-etroit" style="padding:0">
      <p class="fil"><a routerLink="/espace-pro/clients">Fichier clients</a></p>
      <h1>Ajouter un client hors plateforme</h1>
      <p class="discret">Pour un client que vous suivez déjà, sans compte Servisûr. Seuls son nom, son téléphone et sa commune sont enregistrés.</p>
      @if (enAttente()) {
        <p class="encart encart-ocre" role="status">Pas de réseau : l'ajout est en attente. Il partira une seule fois au retour du réseau.</p>
      }
      <form class="pile" (ngSubmit)="ajouter()" novalidate>
        <div class="champ">
          <label for="nom">Nom</label>
          <input id="nom" name="nom" type="text" [(ngModel)]="s.nom" (ngModelChange)="garder()" [attr.aria-invalid]="!!e().nom" aria-describedby="nom-e" />
          @if (e().nom) { <span id="nom-e" class="erreur">{{ e().nom }}</span> }
        </div>
        <div class="champ">
          <label for="tel">Téléphone</label>
          <input id="tel" name="tel" type="tel" placeholder="+243 000 000 000" [(ngModel)]="s.telephone" (ngModelChange)="garder()" [attr.aria-invalid]="!!e().telephone" aria-describedby="tel-e" />
          @if (e().telephone) { <span id="tel-e" class="erreur">{{ e().telephone }}</span> }
        </div>
        <div class="champ">
          <label for="commune">Commune</label>
          <select id="commune" name="commune" [(ngModel)]="s.commune" (ngModelChange)="garder()" [attr.aria-invalid]="!!e().commune" aria-describedby="com-e">
            <option value="">Choisir…</option>
            @for (c of communes; track c) { <option [value]="c">{{ c }}</option> }
          </select>
          @if (e().commune) { <span id="com-e" class="erreur">{{ e().commune }}</span> }
        </div>
        <div class="champ">
          <label class="case"><input type="checkbox" name="accord" [(ngModel)]="s.accord" (ngModelChange)="garder()" [attr.aria-invalid]="!!e().accord" aria-describedby="acc-e" />
            <span>J'atteste avoir l'accord de ce client pour enregistrer ses coordonnées. Je supprimerai sa fiche s'il le demande.</span></label>
          @if (e().accord) { <span id="acc-e" class="erreur">{{ e().accord }}</span> }
        </div>
        <button type="submit" class="btn btn-primaire">Ajouter le client</button>
      </form>
    </div>
  `,
})
export class ClientNouveauPage {
  private readonly crm = inject(Crm);
  private readonly router = inject(Router);
  private readonly retours = inject(Retours);
  private readonly brouillons = inject(Brouillons);
  private readonly reseau = inject(Reseau);
  protected readonly communes = COMMUNES;
  protected readonly e = signal<Partial<Record<'nom' | 'telephone' | 'commune' | 'accord', string>>>({});
  protected readonly enAttente = signal(false);
  protected s: Saisie = this.brouillons.lire<Saisie>(CLE) ?? { nom: '', telephone: '', commune: '', accord: false, cle: `c${Date.now().toString(36)}` };

  constructor() {
    if (this.reseau.estEnAttente(`client:${this.s.cle}`)) this.enAttente.set(true);
    effect(() => {
      this.crm.etat();
      const f = untracked(() => this.crm.ficheParCle(this.s.cle));
      if (f && untracked(() => this.enAttente())) untracked(() => this.fini(f.id));
    });
  }

  protected garder(): void {
    this.brouillons.ecrire(CLE, { ...this.s });
  }

  protected ajouter(): void {
    const r = this.crm.ajouterClient({ ...this.s, commune: this.s.commune as Commune }, this.s.cle);
    if (!r.ok) {
      this.e.set(r.erreurs);
      return;
    }
    this.e.set({});
    if (r.reseau === 'envoye') {
      const f = this.crm.ficheParCle(this.s.cle);
      if (f) this.fini(f.id);
      return;
    }
    this.garder();
    this.enAttente.set(true);
    this.retours.afficher('Pas de réseau : ajout en attente, rien n\'est perdu.', 'attente');
  }

  private fini(id: string): void {
    this.brouillons.effacer(CLE);
    this.enAttente.set(false);
    this.retours.afficher('Client ajouté à votre fichier.');
    this.router.navigate(['/espace-pro/clients', id]);
  }
}
