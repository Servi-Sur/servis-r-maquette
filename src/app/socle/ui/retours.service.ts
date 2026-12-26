import { Injectable, signal } from '@angular/core';

export type GenreMessage = 'succes' | 'info' | 'attente' | 'erreur';

export interface MessageEcran {
  id: number;
  genre: GenreMessage;
  texte: string;
}

export interface DemandeConfirmation {
  titre: string;
  message: string;
  confirmer: string;
  annuler?: string;
  danger?: boolean;
  resoudre: (ok: boolean) => void;
}

/** Messages à l'écran (zone aria-live) et confirmations avant une action définitive. */
@Injectable({ providedIn: 'root' })
export class Retours {
  private compteur = 0;
  readonly messages = signal<MessageEcran[]>([]);
  readonly confirmation = signal<DemandeConfirmation | null>(null);

  afficher(texte: string, genre: GenreMessage = 'succes', dureeMs = 6000): void {
    const id = ++this.compteur;
    this.messages.update((m) => [...m.slice(-2), { id, genre, texte }]);
    if (dureeMs > 0) setTimeout(() => this.fermer(id), dureeMs);
  }

  fermer(id: number): void {
    this.messages.update((m) => m.filter((x) => x.id !== id));
  }

  confirmer(options: Omit<DemandeConfirmation, 'resoudre'>): Promise<boolean> {
    return new Promise((resoudre) => {
      this.confirmation.set({
        ...options,
        resoudre: (ok) => {
          this.confirmation.set(null);
          resoudre(ok);
        },
      });
    });
  }
}
