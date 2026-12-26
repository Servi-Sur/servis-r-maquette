import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Comptes } from '../comptes.service';
import { Horloge } from '../horloge.service';
import { DateFrPipe, TelephonePipe } from '../ui/pipes';
import { Retours } from '../ui/retours.service';

/** Droits sur les données personnelles (FA9, FA17) : voir, exporter, retirer son consentement, supprimer son compte. */
@Component({
  selector: 'app-mes-donnees',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DateFrPipe, TelephonePipe],
  template: `
    <div class="conteneur conteneur-etroit pile">
      <h1>Mes données</h1>
      @if (comptes.courant(); as c) {
        <section class="carte pile-petite" aria-labelledby="t-info">
          <h2 id="t-info">Ce que Servisûr enregistre sur vous</h2>
          <dl class="details">
            <dt>Nom</dt><dd>{{ c.nom }}</dd>
            <dt>Téléphone</dt><dd>{{ c.telephone | telephone }} {{ c.telephoneConfirme ? '(confirmé par WhatsApp)' : '(non confirmé)' }}</dd>
            <dt>Commune</dt><dd>{{ c.commune }}</dd>
            <dt>E-mail</dt><dd>{{ c.email ?? 'non renseigné' }}</dd>
            <dt>Compte créé le</dt><dd>{{ c.creeLe | dateFr }}</dd>
          </dl>
        </section>

        <section class="carte pile-petite" aria-labelledby="t-consent">
          <h2 id="t-consent">Consentement</h2>
          @if (c.consentement.donne) {
            <p><span class="pastille ton-vert">Donné</span> le {{ c.consentement.date | dateFr: 'dateHeure' }}.</p>
            <blockquote class="discret petit">« {{ c.consentement.texte }} »</blockquote>
            <p class="petit">Si vous le retirez, votre profil n'apparaît plus et vous ne pouvez plus envoyer ni recevoir de demandes.</p>
            <button type="button" class="btn btn-danger" (click)="retirer()">Retirer mon consentement</button>
          } @else {
            <p><span class="pastille ton-rouge">Retiré</span> le {{ c.consentement.retireLe | dateFr: 'dateHeure' }}. Votre compte est en pause.</p>
            <button type="button" class="btn btn-primaire" (click)="comptes.redonnerConsentement(c.id)">Donner à nouveau mon consentement</button>
          }
        </section>

        <section class="carte pile-petite" aria-labelledby="t-export">
          <h2 id="t-export">Copie de mes données</h2>
          <p class="petit">Un fichier lisible avec votre compte, vos demandes, vos avis{{ c.role === 'pro' ? ', votre fichier clients, vos devis et vos factures' : '' }}. Dans la version réelle, la loi impose une réponse sous 60 jours ; ici, le fichier est produit tout de suite.</p>
          <button type="button" class="btn" (click)="exporter()">Télécharger mes données (JSON)</button>
        </section>

        <section class="carte pile-petite" aria-labelledby="t-suppr">
          <h2 id="t-suppr">Supprimer mon compte</h2>
          <p class="petit">Votre compte et votre profil sont supprimés. Les avis que vous avez donnés restent, sans votre nom. Délai légal : 30 jours ; ici, immédiat.</p>
          <button type="button" class="btn btn-danger" (click)="supprimer()">Supprimer mon compte</button>
        </section>
      } @else {
        <p>Connectez-vous pour voir vos données.</p>
      }
    </div>
  `,
})
export class MesDonneesPage {
  protected readonly comptes = inject(Comptes);
  private readonly retours = inject(Retours);
  private readonly router = inject(Router);
  private readonly horloge = inject(Horloge);

  protected async retirer(): Promise<void> {
    const c = this.comptes.courant();
    if (!c) return;
    const ok = await this.retours.confirmer({
      titre: 'Retirer votre consentement ?',
      message: "Votre profil ne sera plus visible et vous ne pourrez plus utiliser Servisûr tant que vous ne l'aurez pas redonné.",
      confirmer: 'Retirer',
      danger: true,
    });
    if (!ok) return;
    this.comptes.retirerConsentement(c.id);
    this.retours.afficher('Consentement retiré.');
  }

  protected exporter(): void {
    const c = this.comptes.courant();
    if (!c) return;
    const donnees = this.comptes.exporter(c.id);
    const blob = new Blob([JSON.stringify(donnees, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `servisur-mes-donnees-${this.horloge.maintenant().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.retours.afficher('Fichier téléchargé.');
  }

  protected async supprimer(): Promise<void> {
    const c = this.comptes.courant();
    if (!c) return;
    const ok = await this.retours.confirmer({
      titre: 'Supprimer définitivement votre compte ?',
      message: 'Cette action ne peut pas être annulée. Pensez à télécharger vos données avant.',
      confirmer: 'Supprimer mon compte',
      danger: true,
    });
    if (!ok) return;
    this.comptes.supprimer(c.id);
    this.retours.afficher('Compte supprimé.');
    this.router.navigateByUrl('/');
  }
}
