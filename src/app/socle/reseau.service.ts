import { computed, inject, Injectable } from '@angular/core';
import { EtatSocleService } from './etat-socle';

export type Resultat = 'envoye' | 'en_attente' | 'deja_en_attente';

type Gestionnaire = (charge: never) => void;

/**
 * Réseau simulé. Une action « serveur » passe par executer() :
 * en ligne, elle part tout de suite ; hors ligne, elle est mise en file une seule fois
 * (clé d'idempotence), puis envoyée une seule fois au retour du réseau.
 * La file est sauvegardée avec l'état : elle survit à un rechargement de page.
 */
@Injectable({ providedIn: 'root' })
export class Reseau {
  private readonly socle = inject(EtatSocleService);
  private readonly gestionnaires = new Map<string, Gestionnaire>();

  readonly enLigne = computed(() => this.socle.etat().enLigne);
  readonly fileAttente = computed(() => this.socle.etat().fileAttente);

  /** Chaque domaine déclare comment exécuter ses actions différées. */
  enregistrer<T>(type: string, gestionnaire: (charge: T) => void): void {
    this.gestionnaires.set(type, gestionnaire as Gestionnaire);
  }

  executer<T>(action: { cle: string; type: string; charge: T; description: string }): Resultat {
    if (this.enLigne()) {
      this.lancer(action.type, action.charge);
      return 'envoye';
    }
    if (this.fileAttente().some((a) => a.cle === action.cle)) return 'deja_en_attente';
    this.socle.modifier((s) => ({
      ...s,
      fileAttente: [...s.fileAttente, { ...action, creeLe: s.horloge }],
    }));
    return 'en_attente';
  }

  estEnAttente(cle: string): boolean {
    return this.fileAttente().some((a) => a.cle === cle);
  }

  couper(): void {
    this.socle.modifier((s) => ({ ...s, enLigne: false }));
  }

  /** Rétablit le réseau et vide la file : chaque action part une seule fois. Renvoie le nombre d'actions envoyées. */
  retablir(): number {
    this.socle.modifier((s) => ({ ...s, enLigne: true }));
    const file = this.fileAttente();
    this.socle.modifier((s) => ({ ...s, fileAttente: [] }));
    for (const action of file) this.lancer(action.type, action.charge);
    return file.length;
  }

  private lancer(type: string, charge: unknown): void {
    const g = this.gestionnaires.get(type);
    if (!g) throw new Error(`Aucun gestionnaire pour l'action ${type}`);
    g(charge as never);
  }
}
