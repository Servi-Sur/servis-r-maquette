import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Comptes } from '../comptes.service';
import { messageOtp, OTP_DUREE_MINUTES, OTP_ESSAIS_MAX } from '../regles/otp';
import { DateFrPipe, TelephonePipe } from '../ui/pipes';
import { Retours } from '../ui/retours.service';
import { accueilDuRole } from './connexion.page';

/**
 * Vérification du numéro par code à usage unique envoyé par SMS (R1, FA5, FA7, FA10).
 * Dans la maquette, le SMS arrive dans la boîte d'envoi de la barre de démo (rôle de MessagePit).
 */
@Component({
  selector: 'app-activation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TelephonePipe, DateFrPipe],
  template: `
    <div class="conteneur conteneur-etroit pile">
      @if (compte(); as c) {
        <h1>Vérifier votre numéro</h1>
        @if (c.telephoneConfirme) {
          <div class="encart" role="status">Le numéro {{ c.telephone | telephone }} est déjà vérifié.</div>
          <a class="btn btn-primaire" [routerLink]="accueil()">Continuer</a>
        } @else {
          @if (echec()) {
            <div class="encart encart-rouge pile-petite" role="alert" data-test="otp-echec">
              <strong>L'envoi du code a échoué.</strong>
              <span>Le SMS n'a pas pu partir (pas de réseau). Vérifiez votre connexion, puis réessayez.</span>
              <button type="button" class="btn btn-primaire" (click)="envoyer()">Réessayer l'envoi</button>
            </div>
          } @else if (c.otp) {
            <p>
              Nous avons envoyé un code à 6 chiffres par SMS au <strong>{{ c.telephone | telephone }}</strong>, à {{ c.otp.envoyeLe | dateFr: 'heure' }}.
              Il est valable {{ duree }} minutes.
            </p>
            <p class="aide">Maquette : aucun SMS ne part. Le message est dans la « Boîte d'envoi » de la barre de démo, qui joue le rôle de MessagePit.</p>
          }
          <form class="carte pile-petite" (ngSubmit)="verifier()" novalidate>
            <div class="champ">
            <label for="code">Code reçu par SMS</label>
            <input id="code" name="code" type="text" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7"
              [(ngModel)]="code" [attr.aria-invalid]="!!erreur()" aria-describedby="code-aide code-err" />
            <span class="aide" id="code-aide">{{ essaisMax }} essais au maximum par code.</span>
            @if (erreur()) { <span id="code-err" class="erreur" role="alert" data-test="otp-erreur">{{ erreur() }}</span> }
            </div>
            <button type="submit" class="btn btn-primaire btn-bloc">Vérifier</button>
          </form>
          <button type="button" class="btn btn-neutre" (click)="envoyer(true)" data-test="otp-renvoyer">Renvoyer un code</button>
        }
      } @else {
        <h1>Compte introuvable</h1>
        <p><a routerLink="/compte/inscription">Créer un compte</a></p>
      }
    </div>
  `,
  styles: `.code { font-size: 1.375rem; letter-spacing: .3em; max-width: 12em; }`,
})
export class ActivationPage implements OnInit {
  private readonly comptes = inject(Comptes);
  private readonly router = inject(Router);
  private readonly retours = inject(Retours);
  readonly id = input.required<string>();
  protected readonly compte = computed(() => this.comptes.parId(this.id()));
  protected readonly accueil = computed(() => accueilDuRole(this.compte()?.role ?? 'visiteur'));
  protected readonly erreur = signal('');
  protected readonly echec = signal(false);
  protected readonly duree = OTP_DUREE_MINUTES;
  protected readonly essaisMax = OTP_ESSAIS_MAX;
  protected code = '';

  ngOnInit(): void {
    const c = this.compte();
    if (c && !c.telephoneConfirme && !c.otp) this.envoyer();
  }

  protected envoyer(renvoi = false): void {
    const r = this.comptes.envoyerCode(this.id());
    this.echec.set(r === 'echec');
    if (r === 'envoye') {
      this.erreur.set('');
      this.code = '';
      if (renvoi) this.retours.afficher('Nouveau code envoyé par SMS. L\'ancien ne marche plus.', 'info');
    } else if (r === 'echec') {
      this.retours.afficher('L\'envoi du code a échoué. Réessayez quand le réseau revient.', 'erreur');
    }
  }

  protected verifier(): void {
    const v = this.comptes.verifierCode(this.id(), this.code);
    if (!v.ok) {
      this.erreur.set(messageOtp(v));
      return;
    }
    const c = this.compte()!;
    this.comptes.connecter(c.id);
    this.retours.afficher('Numéro vérifié : votre compte est activé.');
    void this.router.navigateByUrl(c.role === 'pro' ? '/espace-pro/verification' : accueilDuRole(c.role));
  }
}
