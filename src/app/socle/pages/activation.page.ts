import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NUMERO_SERVISUR } from '../communication.service';
import { Comptes } from '../comptes.service';
import { TelephonePipe } from '../ui/pipes';
import { Retours } from '../ui/retours.service';
import { accueilDuRole } from './connexion.page';

/**
 * Activation du compte (R1, FA5, FA7) : par le code reçu par e-mail,
 * ou par WhatsApp (l'utilisateur envoie le code au numéro de Servisûr ; la réception est simulée).
 * Sert aussi à un professionnel activé par e-mail pour confirmer son numéro (badge vérifié, R6).
 */
@Component({
  selector: 'app-activation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TelephonePipe],
  template: `
    <div class="conteneur conteneur-etroit pile">
      @if (compte(); as c) {
        <h1>{{ c.statut === 'a_activer' ? 'Activer votre compte' : 'Confirmer votre numéro' }}</h1>
        @if (c.statut === 'a_activer' && c.email && mode() === 'email') {
          <section class="carte pile" aria-labelledby="t-email">
            <h2 id="t-email">Code reçu par e-mail</h2>
            <p>Nous avons envoyé un code à <strong>{{ c.email }}</strong>. Il est visible dans la « Boîte d'envoi » de la barre de démo.</p>
            <form class="pile-petite" (ngSubmit)="activerParCode()">
              <div class="champ">
                <label for="code">Code à 6 chiffres</label>
                <input id="code" name="code" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code" [(ngModel)]="code"
                  [attr.aria-invalid]="!!erreur()" aria-describedby="code-err" />
                @if (erreur()) { <span id="code-err" class="erreur">{{ erreur() }}</span> }
              </div>
              <button type="submit" class="btn btn-primaire">Activer mon compte</button>
            </form>
            <button type="button" class="btn btn-lien" (click)="mode.set('whatsapp')">Je n'ai pas reçu l'e-mail : activer par WhatsApp</button>
          </section>
        } @else {
          <section class="carte pile" aria-labelledby="t-wa">
            <h2 id="t-wa">Par WhatsApp</h2>
            @if (c.statut === 'a_activer' && !c.email) {
              <p>Vous n'avez pas donné d'e-mail : activez votre compte en envoyant ce code depuis votre WhatsApp. Cela confirme aussi votre numéro, sans SMS à payer.</p>
            } @else if (c.statut === 'a_activer') {
              <p>Envoyez ce code depuis votre WhatsApp : votre compte sera activé et votre numéro confirmé.</p>
            } @else {
              <p>Votre compte est activé par e-mail. Pour obtenir le badge « vérifié », confirmez aussi votre numéro en envoyant ce code depuis votre WhatsApp.</p>
            }
            <ol class="pile-petite">
              <li>Envoyez depuis le numéro <strong>{{ c.telephone | telephone }}</strong></li>
              <li>au numéro de Servisûr <strong>{{ numeroServisur | telephone }}</strong></li>
              <li>le message : <strong class="code">SERVISUR {{ codeWhatsApp() }}</strong></li>
            </ol>
            <button type="button" class="btn btn-primaire" (click)="envoyerWhatsApp()">Envoyer depuis WhatsApp</button>
            <p class="aide">Maquette : WhatsApp ne s'ouvre pas. L'envoi et la réception par Servisûr sont simulés et visibles dans la boîte d'envoi.</p>
            @if (c.statut === 'a_activer' && c.email) {
              <button type="button" class="btn btn-lien" (click)="mode.set('email')">Revenir au code par e-mail</button>
            }
          </section>
        }
      } @else {
        <p>Compte introuvable. <a routerLink="/compte/inscription">Créer un compte</a></p>
      }
    </div>
  `,
  styles: `.code { font-size: 1.25rem; letter-spacing: .08em; background: var(--vert-clair); padding: 2px 8px; border-radius: 6px; }`,
})
export class ActivationPage implements OnInit {
  private readonly comptes = inject(Comptes);
  private readonly router = inject(Router);
  private readonly retours = inject(Retours);
  readonly id = input.required<string>();
  protected readonly numeroServisur = NUMERO_SERVISUR;
  protected readonly compte = computed(() => this.comptes.parId(this.id()));
  protected readonly mode = signal<'email' | 'whatsapp'>('email');
  protected readonly erreur = signal('');
  protected readonly codeWhatsApp = computed(() => this.compte()?.codeActivation ?? '');
  protected code = '';

  ngOnInit(): void {
    // Un professionnel activé par e-mail n'a plus de code : on en crée un pour WhatsApp.
    if (this.compte() && !this.compte()!.codeActivation) this.comptes.codePourWhatsApp(this.id());
    if (this.compte() && !this.compte()!.email) this.mode.set('whatsapp');
  }

  protected activerParCode(): void {
    if (!this.comptes.activerParCode(this.id(), this.code)) {
      this.erreur.set('Code incorrect. Vérifiez le code reçu par e-mail.');
      return;
    }
    this.terminer('Compte activé par e-mail.');
  }

  protected envoyerWhatsApp(): void {
    if (!this.comptes.confirmerParWhatsApp(this.id())) {
      this.retours.afficher('Ce compte ne peut pas être confirmé.', 'erreur');
      return;
    }
    this.terminer('Message reçu par Servisûr : votre numéro est confirmé.');
  }

  private terminer(message: string): void {
    const c = this.compte()!;
    this.comptes.connecter(c.id);
    this.retours.afficher(message);
    this.router.navigateByUrl(c.role === 'pro' ? '/espace-pro/verification' : accueilDuRole(c.role));
  }
}
