import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Brouillons } from '../brouillons.service';
import { Comptes } from '../comptes.service';
import { COMMUNES } from '../referentiel/communes';
import { ErreursInscription, SaisieInscription, TEXTE_CONSENTEMENT } from '../regles/comptes';

const CLE = 'inscription';

/** Inscription client ou professionnel (R1, FA7, FA9). */
@Component({
  selector: 'app-inscription',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="conteneur conteneur-etroit">
      <h1>Créer un compte</h1>
      <form class="pile" (ngSubmit)="valider()" novalidate>
        <fieldset>
          <legend>Je suis</legend>
          <label class="case"><input type="radio" name="role" value="client" [(ngModel)]="s.role" (ngModelChange)="garder()" /> Un client : je cherche un professionnel</label>
          <label class="case"><input type="radio" name="role" value="pro" [(ngModel)]="s.role" (ngModelChange)="garder()" /> Un professionnel : je propose mes services</label>
        </fieldset>
        <div class="champ">
          <label for="nom">Nom et prénom</label>
          <input id="nom" name="nom" type="text" autocomplete="name" [(ngModel)]="s.nom" (ngModelChange)="garder()"
            [attr.aria-invalid]="!!erreurs().nom" aria-describedby="nom-err" />
          @if (erreurs().nom) { <span id="nom-err" class="erreur">{{ erreurs().nom }}</span> }
        </div>
        <div class="champ">
          <label for="tel">Téléphone</label>
          <span class="aide" id="tel-aide">Format : +243 000 000 000. Un numéro ne peut avoir qu'un seul compte.</span>
          <input id="tel" name="tel" type="tel" autocomplete="tel" [(ngModel)]="s.telephone" (ngModelChange)="garder()"
            [attr.aria-invalid]="!!erreurs().telephone" aria-describedby="tel-aide tel-err" />
          @if (erreurs().telephone) { <span id="tel-err" class="erreur">{{ erreurs().telephone }}</span> }
        </div>
        <div class="champ">
          <label for="commune">Commune</label>
          <select id="commune" name="commune" [(ngModel)]="s.commune" (ngModelChange)="garder()" [attr.aria-invalid]="!!erreurs().commune" aria-describedby="commune-err">
            <option value="">Choisir…</option>
            @for (c of communes; track c) { <option [value]="c">{{ c }}</option> }
          </select>
          @if (erreurs().commune) { <span id="commune-err" class="erreur">{{ erreurs().commune }}</span> }
        </div>
        <div class="champ">
          <label for="email">E-mail (facultatif)</label>
          <span class="aide" id="email-aide">Pour recevoir votre code. Sans e-mail, vous activerez votre compte par WhatsApp.</span>
          <input id="email" name="email" type="email" autocomplete="email" [(ngModel)]="s.email" (ngModelChange)="garder()"
            [attr.aria-invalid]="!!erreurs().email" aria-describedby="email-aide email-err" />
          @if (erreurs().email) { <span id="email-err" class="erreur">{{ erreurs().email }}</span> }
        </div>
        <div class="champ">
          <label class="case">
            <input type="checkbox" name="consentement" [(ngModel)]="s.consentement" (ngModelChange)="garder()"
              [attr.aria-invalid]="!!erreurs().consentement" aria-describedby="consent-err" />
            <span>{{ texteConsentement }}</span>
          </label>
          @if (erreurs().consentement) { <span id="consent-err" class="erreur">{{ erreurs().consentement }}</span> }
        </div>
        <button type="submit" class="btn btn-primaire btn-bloc">Créer mon compte</button>
        <p class="centre">Déjà inscrit ? <a routerLink="/compte/connexion">Se connecter</a></p>
      </form>
    </div>
  `,
})
export class InscriptionPage {
  private readonly comptes = inject(Comptes);
  private readonly router = inject(Router);
  private readonly brouillons = inject(Brouillons);
  protected readonly communes = COMMUNES;
  protected readonly texteConsentement = TEXTE_CONSENTEMENT;
  protected readonly erreurs = signal<ErreursInscription>({});
  protected s: SaisieInscription = this.brouillons.lire<SaisieInscription>(CLE) ?? {
    role: 'client', nom: '', telephone: '', commune: '', email: '', consentement: false,
  };

  protected garder(): void {
    this.brouillons.ecrire(CLE, { ...this.s });
  }

  protected valider(): void {
    const r = this.comptes.inscrire(this.s);
    if (!r.ok) {
      this.erreurs.set(r.erreurs);
      const premier = Object.keys(r.erreurs)[0];
      const id = premier === 'telephone' ? 'tel' : premier === 'consentement' ? 'consentement' : premier;
      setTimeout(() => (document.getElementById(id) ?? document.querySelector<HTMLElement>(`[name=${id}]`))?.focus());
      return;
    }
    this.brouillons.effacer(CLE);
    this.router.navigate(['/compte/activation', r.compte.id]);
  }
}
