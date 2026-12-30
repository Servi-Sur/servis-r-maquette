import { ChangeDetectionStrategy, Component, computed, effect, inject, input, OnInit, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Brouillons } from '../../socle/brouillons.service';
import { Reseau } from '../../socle/reseau.service';
import { AccesRefuse } from '../../socle/ui/acces-refuse.component';
import { Icone } from '../../socle/ui/icone.component';
import { MontantPipe } from '../../socle/ui/pipes';
import { Retours } from '../../socle/ui/retours.service';
import { totalLignes } from '../regles/documents';
import { Crm, SaisieDevis } from '../services/crm.service';

interface Brouillon {
  s: SaisieDevis;
  cle: string;
}

/** FP8 : devis en lignes, total automatique, devise CDF ou USD. Brouillon conservé (FA4). */
@Component({
  selector: 'app-devis-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, AccesRefuse, Icone, MontantPipe],
  template: `
    @if (refuse()) {
      <app-acces-refuse message="Ce devis appartient à un autre professionnel." retour="/espace-pro/devis" />
    } @else if (b) {
      <div class="pile">
        <p class="fil"><a routerLink="/espace-pro/devis">Devis et factures</a></p>
        <h1>{{ titre() }}</h1>
        @if (precedent(); as p) {
          @if (p.modification; as m) {
            <p class="encart encart-ocre" data-test="rappel-modification"><span class="gras">Le client a demandé :</span> « {{ m.commentaire }} »</p>
          }
        }
        @if (enAttente()) {
          <p class="encart encart-ocre" role="status" data-test="devis-attente">Pas de réseau : le devis est gardé sur ce téléphone et sera créé une seule fois au retour du réseau.</p>
        }
        <form class="pile" (ngSubmit)="enregistrer(true)" novalidate>
          <div class="grille grille-2">
            <div class="champ">
              <label for="client">Client</label>
              <select id="client" name="client" [(ngModel)]="b.s.ficheId" (ngModelChange)="garder()">
                <option value="">Choisir…</option>
                @for (f of crm.fiches(); track f.id) { <option [value]="f.id">{{ f.nom }}{{ f.clientCompteId ? '' : ' (hors plateforme)' }}</option> }
              </select>
              <a class="petit" routerLink="/espace-pro/clients/nouveau">Client absent ? L'ajouter</a>
            </div>
            <div class="champ">
              <label for="devise">Devise</label>
              <select id="devise" name="devise" [(ngModel)]="b.s.devise" (ngModelChange)="garder()">
                <option value="CDF">Franc congolais (FC)</option><option value="USD">Dollar (USD)</option>
              </select>
            </div>
          </div>
          <div class="champ">
            <label for="objet">Objet</label>
            <input id="objet" name="objet" type="text" placeholder="Exemple : installation de prises" [(ngModel)]="b.s.objet" (ngModelChange)="garder()" />
          </div>
          <fieldset class="pile-petite">
            <legend>Lignes</legend>
            @for (l of b.s.lignes; track $index; let i = $index) {
              <div class="ligne">
                <div class="champ lib"><label [for]="'l' + i">Désignation</label><input [id]="'l' + i" [name]="'l' + i" type="text" [(ngModel)]="l.libelle" (ngModelChange)="garder()" /></div>
                <div class="champ"><label [for]="'q' + i">Quantité</label><input [id]="'q' + i" [name]="'q' + i" type="number" min="1" step="1" [(ngModel)]="l.quantite" (ngModelChange)="garder()" /></div>
                <div class="champ"><label [for]="'p' + i">Prix unitaire</label><input [id]="'p' + i" [name]="'p' + i" type="number" min="0" [(ngModel)]="l.prixUnitaire" (ngModelChange)="garder()" /></div>
                <p class="sous-total nombre" aria-label="Sous-total">{{ (l.quantite || 0) * (l.prixUnitaire || 0) | montant: b.s.devise }}</p>
                <button type="button" class="btn btn-lien" (click)="retirerLigne(i)" [attr.aria-label]="'Retirer la ligne ' + (i + 1)" [disabled]="b.s.lignes.length === 1"><app-icone nom="poubelle" /></button>
              </div>
            }
            <button type="button" class="btn btn-neutre" (click)="ajouterLigne()"><app-icone nom="plus" />Ajouter une ligne</button>
          </fieldset>
          <p class="total">Total : <strong class="nombre">{{ total() | montant: b.s.devise }}</strong></p>
          @if (erreur()) { <p class="erreur" role="alert">{{ erreur() }}</p> }
          <div class="rangee">
            <button type="submit" class="btn btn-primaire" data-test="envoyer-devis">{{ id() ? 'Enregistrer et envoyer' : 'Créer et envoyer' }}</button>
            <button type="button" class="btn" (click)="enregistrer(false)">Enregistrer en brouillon</button>
          </div>
          <p class="aide">Le numéro est attribué automatiquement. Un devis envoyé ne se modifie plus.</p>
        </form>
      </div>
    }
  `,
  styles: `.ligne { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; align-items: end; padding-bottom: 8px; border-bottom: 1px solid var(--bordure); }
    .ligne .lib { grid-column: 1 / -1; }
    @media (min-width: 900px) { .ligne { grid-template-columns: 3fr 90px 140px 130px 44px; } .ligne .lib { grid-column: auto; } }
    .sous-total { margin: 0 0 10px; text-align: right; }
    .total { font-size: 1.125rem; text-align: right; }`,
})
export class DevisFormPage implements OnInit {
  protected readonly crm = inject(Crm);
  private readonly brouillons = inject(Brouillons);
  private readonly retours = inject(Retours);
  private readonly router = inject(Router);
  private readonly reseau = inject(Reseau);
  readonly id = input<string>();
  readonly client = input<string>();
  protected readonly erreur = signal('');
  protected readonly refuse = signal(false);
  protected readonly version = signal(0);
  protected readonly enAttente = signal(false);
  protected b: Brouillon | null = null;
  /** Version précédente, si ce brouillon est une nouvelle version (R19). */
  protected readonly precedent = computed(() => {
    const id = this.id();
    const d = id ? this.crm.devis().find((x) => x.id === id) : undefined;
    return d?.remplaceId ? this.crm.devis().find((x) => x.id === d.remplaceId) : undefined;
  });
  protected readonly titre = computed(() => {
    const id = this.id();
    if (!id) return 'Nouveau devis';
    const d = this.crm.devis().find((x) => x.id === id);
    return d && (d.version ?? 1) > 1 ? `Devis ${d.numero}, version ${d.version}` : 'Modifier le devis';
  });
  protected readonly total = computed(() => {
    this.version();
    return this.b ? totalLignes(this.b.s.lignes.map((l) => ({ ...l, quantite: Number(l.quantite) || 0, prixUnitaire: Number(l.prixUnitaire) || 0 }))) : 0;
  });

  constructor() {
    effect(() => {
      this.crm.etat();
      const b = untracked(() => this.b);
      if (!b || !untracked(() => this.enAttente())) return;
      const d = untracked(() => this.crm.devisParCle(b.cle));
      if (d) untracked(() => this.fini(d.id, 'Devis créé au retour du réseau.'));
    });
  }

  private get cleBrouillon(): string {
    return this.id() ? `devis:${this.id()}` : 'devis:nouveau';
  }

  ngOnInit(): void {
    if (this.id()) {
      const a = this.crm.unDevis(this.id()!);
      if (a.statut !== 'ok') {
        this.refuse.set(a.statut === 'refuse');
        if (a.statut === 'introuvable') this.router.navigateByUrl('/espace-pro/devis');
        return;
      }
      const d = a.valeur;
      this.b = this.brouillons.lire<Brouillon>(this.cleBrouillon) ?? {
        cle: d.id,
        s: { ficheId: d.ficheId, objet: d.objet, devise: d.devise, lignes: d.lignes.map((l) => ({ ...l })) },
      };
      return;
    }
    const existant = this.brouillons.lire<Brouillon>(this.cleBrouillon);
    if (existant && this.crm.devisParCle(existant.cle)) this.brouillons.effacer(this.cleBrouillon);
    this.b =
      (existant && !this.crm.devisParCle(existant.cle) ? existant : null) ?? {
        cle: `d${Date.now().toString(36)}`,
        s: { ficheId: this.client() ?? '', objet: '', devise: 'CDF', lignes: [{ libelle: '', quantite: 1, prixUnitaire: 0 }] },
      };
    if (this.client()) this.b.s.ficheId = this.client()!;
    if (this.reseau.estEnAttente(`devis:${this.b.cle}`)) this.enAttente.set(true);
  }

  protected garder(): void {
    this.version.update((n) => n + 1);
    if (this.b) this.brouillons.ecrire(this.cleBrouillon, { cle: this.b.cle, s: structuredClone(this.b.s) });
  }

  protected ajouterLigne(): void {
    this.b?.s.lignes.push({ libelle: '', quantite: 1, prixUnitaire: 0 });
    this.garder();
  }

  protected retirerLigne(i: number): void {
    this.b?.s.lignes.splice(i, 1);
    this.garder();
  }

  protected enregistrer(envoyer: boolean): void {
    if (!this.b) return;
    const s: SaisieDevis = { ...this.b.s, lignes: this.b.s.lignes.map((l) => ({ libelle: l.libelle, quantite: Number(l.quantite), prixUnitaire: Number(l.prixUnitaire) })) };
    if (this.id()) {
      const err = this.crm.modifierDevis(this.id()!, s) ?? (envoyer ? this.crm.envoyerDevis(this.id()!) : null);
      this.erreur.set(err ?? '');
      if (!err) this.fini(this.id()!, envoyer ? 'Devis envoyé.' : 'Brouillon enregistré.');
      return;
    }
    const r = this.crm.enregistrerDevis(s, envoyer, this.b.cle);
    if (!r.ok) {
      this.erreur.set(r.raison);
      return;
    }
    this.erreur.set('');
    if (r.reseau === 'envoye') {
      const d = this.crm.devisParCle(this.b.cle);
      if (d) this.fini(d.id, envoyer ? `Devis ${d.numero} créé et envoyé.` : `Brouillon ${d.numero} enregistré.`);
      return;
    }
    this.garder();
    this.enAttente.set(true);
    this.retours.afficher(r.reseau === 'deja_en_attente' ? 'Ce devis est déjà en attente : il ne sera créé qu\'une fois.' : 'Pas de réseau : devis gardé, il sera créé au retour du réseau.', 'attente');
  }

  private fini(id: string, message: string): void {
    this.brouillons.effacer(this.cleBrouillon);
    this.enAttente.set(false);
    this.retours.afficher(message);
    this.router.navigate(['/espace-pro/devis', id]);
  }
}
