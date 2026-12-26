import { computed, inject, Injectable, InjectionToken, Signal, signal } from '@angular/core';

/** Incrémenter à chaque changement de forme des données : l'ancien état est alors ignoré. */
export const VERSION_ETAT = 3;
export const CLE_STOCKAGE = 'servisur-maquette.etat';

export interface DonneesApplication {
  /** Compteur pour des identifiants lisibles et déterministes. */
  sequence: number;
  tranches: Record<string, unknown>;
}

interface EtatSauvegarde {
  version: number;
  donnees: DonneesApplication;
}

/** Fournit le jeu de données initial (le jeu de démo). Fourni par l'application, pas par le socle. */
export const FABRIQUE_ETAT_INITIAL = new InjectionToken<() => DonneesApplication>('FABRIQUE_ETAT_INITIAL');

/**
 * Store unique de l'application. Chaque domaine possède sa tranche (socle, marketplace, crm)
 * et n'y accède que par sa clé : le socle ne connaît pas les types des domaines.
 * Chaque modification est sauvegardée aussitôt dans localStorage.
 */
@Injectable({ providedIn: 'root' })
export class Store {
  private readonly fabrique = inject(FABRIQUE_ETAT_INITIAL);
  private readonly chargement = this.charger();
  private readonly etat = signal<DonneesApplication>(this.chargement.donnees);
  private readonly cache = new Map<string, Signal<unknown>>();

  /** Vrai si l'état sauvegardé était absent, illisible ou d'une autre version. */
  readonly repartiDuJeuDeDemo: boolean = this.chargement.neuf;

  constructor() {
    // Une autre fenêtre de la maquette (par exemple l'aperçu mobile) a modifié l'état : on le reprend.
    globalThis.addEventListener?.('storage', (e: StorageEvent) => {
      if (e.key !== CLE_STOCKAGE || !e.newValue) return;
      const d = this.validerSauvegarde(e.newValue);
      if (d) this.etat.set(d);
    });
  }

  tranche<T>(cle: string): Signal<T> {
    let s = this.cache.get(cle);
    if (!s) {
      s = computed(() => this.etat().tranches[cle]);
      this.cache.set(cle, s);
    }
    return s as Signal<T>;
  }

  lire<T>(cle: string): T {
    return this.etat().tranches[cle] as T;
  }

  modifier<T>(cle: string, fn: (tranche: T) => T): void {
    this.etat.update((e) => ({ ...e, tranches: { ...e.tranches, [cle]: fn(e.tranches[cle] as T) } }));
    this.sauvegarder();
  }

  /**
   * Comme modifier(), mais si le navigateur refuse d'enregistrer (stockage plein),
   * la modification est annulée et la fonction renvoie false : rien n'est perdu ni à moitié écrit.
   */
  modifierSiPossible<T>(cle: string, fn: (tranche: T) => T): boolean {
    const avant = this.etat();
    this.etat.update((e) => ({ ...e, tranches: { ...e.tranches, [cle]: fn(e.tranches[cle] as T) } }));
    if (this.ecrire(this.etat())) return true;
    this.etat.set(avant);
    return false;
  }

  /**
   * Teste s'il reste la place de `caracteres` caractères dans le stockage du navigateur (écriture d'essai effacée aussitôt).
   * Sert avant d'enregistrer des photos : on prévient au lieu d'échouer.
   */
  placeDisponible(caracteres: number): boolean {
    const cle = `${CLE_STOCKAGE}.essai`;
    try {
      globalThis.localStorage?.setItem(cle, 'x'.repeat(caracteres));
      globalThis.localStorage?.removeItem(cle);
      return true;
    } catch {
      try {
        globalThis.localStorage?.removeItem(cle);
      } catch {
        // rien
      }
      return false;
    }
  }

  nouvelId(prefixe: string): string {
    const n = this.etat().sequence + 1;
    this.etat.update((e) => ({ ...e, sequence: n }));
    this.sauvegarder();
    return `${prefixe}-${n}`;
  }

  /** Repart du jeu de démo. */
  reinitialiser(): void {
    this.etat.set(this.fabrique());
    this.sauvegarder();
  }

  instantane(): string {
    return JSON.stringify(this.etat());
  }

  restaurer(json: string): boolean {
    const donnees = this.valider(json);
    if (!donnees) return false;
    this.etat.set(donnees);
    this.sauvegarder();
    return true;
  }

  private charger(): { donnees: DonneesApplication; neuf: boolean } {
    let brut: string | null = null;
    try {
      brut = globalThis.localStorage?.getItem(CLE_STOCKAGE) ?? null;
    } catch {
      brut = null;
    }
    const sauvegarde = brut ? this.validerSauvegarde(brut) : null;
    if (sauvegarde) return { donnees: sauvegarde, neuf: false };
    const neuf = this.fabrique();
    this.ecrire(neuf);
    return { donnees: neuf, neuf: true };
  }

  private validerSauvegarde(brut: string): DonneesApplication | null {
    try {
      const objet = JSON.parse(brut) as Partial<EtatSauvegarde>;
      if (objet?.version !== VERSION_ETAT || !objet.donnees) return null;
      return this.valider(JSON.stringify(objet.donnees));
    } catch {
      return null;
    }
  }

  /** Contrôle de forme minimal : mêmes tranches que le jeu de démo. */
  private valider(json: string): DonneesApplication | null {
    try {
      const d = JSON.parse(json) as Partial<DonneesApplication>;
      if (typeof d?.sequence !== 'number' || !d.tranches || typeof d.tranches !== 'object') return null;
      const attendues = Object.keys(this.fabrique().tranches).sort().join(',');
      const presentes = Object.keys(d.tranches).sort().join(',');
      if (attendues !== presentes) return null;
      if (Object.values(d.tranches).some((t) => t === null || typeof t !== 'object')) return null;
      return d as DonneesApplication;
    } catch {
      return null;
    }
  }

  private sauvegarder(): void {
    this.ecrire(this.etat());
  }

  /** Renvoie false si le navigateur refuse l'écriture (stockage plein ou interdit). */
  private ecrire(donnees: DonneesApplication): boolean {
    try {
      const s: EtatSauvegarde = { version: VERSION_ETAT, donnees };
      globalThis.localStorage?.setItem(CLE_STOCKAGE, JSON.stringify(s));
      return true;
    } catch {
      // Stockage plein ou interdit : la démo continue en mémoire.
      return false;
    }
  }
}
