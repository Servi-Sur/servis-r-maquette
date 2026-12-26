import { computed, inject, Injectable } from '@angular/core';
import { EtatSocleService } from './etat-socle';
import { Canal, MessageSimule } from './socle.modeles';

export const NUMERO_SERVISUR = '+243000000999';
export const EMAIL_SERVISUR = 'ne-pas-repondre@servisur.exemple.test';

/** Notifications internes et boîte d'envoi simulée (e-mails et WhatsApp). */
@Injectable({ providedIn: 'root' })
export class Communication {
  private readonly socle = inject(EtatSocleService);

  readonly boiteEnvoi = computed(() => this.socle.etat().boiteEnvoi);

  notificationsDe(compteId: string) {
    return computed(() => this.socle.etat().notifications.filter((n) => n.compteId === compteId));
  }

  notifier(compteId: string, texte: string, lien?: string): void {
    const id = this.socle.id('notif');
    this.socle.modifier((s) => ({
      ...s,
      notifications: [{ id, compteId, texte, lien, date: s.horloge, lue: false }, ...s.notifications],
    }));
  }

  marquerLues(compteId: string): void {
    this.socle.modifier((s) => ({
      ...s,
      notifications: s.notifications.map((n) => (n.compteId === compteId ? { ...n, lue: true } : n)),
    }));
  }

  envoyer(m: { canal: Canal; sens?: 'sortant' | 'entrant'; de?: string; a: string; objet: string; corps: string }): MessageSimule {
    const message: MessageSimule = {
      id: this.socle.id('msg'),
      canal: m.canal,
      sens: m.sens ?? 'sortant',
      de: m.de ?? (m.canal === 'email' ? EMAIL_SERVISUR : NUMERO_SERVISUR),
      a: m.a,
      objet: m.objet,
      corps: m.corps,
      date: this.socle.etat().horloge,
    };
    this.socle.modifier((s) => ({ ...s, boiteEnvoi: [message, ...s.boiteEnvoi] }));
    return message;
  }
}
