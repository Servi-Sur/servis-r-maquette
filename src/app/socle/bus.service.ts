import { inject, Injectable } from '@angular/core';
import { EtatSocleService } from './etat-socle';
import { decrireEvenement, Evenement, EvenementDe, ROUTAGE, TypeEvenement } from './evenements';

type Abonne<T extends TypeEvenement> = (e: EvenementDe<T>) => void;

/** Nombre maximal d'entrées gardées dans le journal. */
const TAILLE_JOURNAL = 300;

/**
 * Bus d'événements typés entre la marketplace et le CRM.
 * Diffusion synchrone ; chaque événement est inscrit au journal en langage clair.
 */
@Injectable({ providedIn: 'root' })
export class BusEvenements {
  private readonly socle = inject(EtatSocleService);
  private readonly abonnes = new Map<TypeEvenement, Abonne<TypeEvenement>[]>();

  abonner<T extends TypeEvenement>(type: T, abonne: Abonne<T>): () => void {
    const liste = this.abonnes.get(type) ?? [];
    liste.push(abonne as unknown as Abonne<TypeEvenement>);
    this.abonnes.set(type, liste);
    return () => {
      const l = this.abonnes.get(type) ?? [];
      this.abonnes.set(type, l.filter((a) => a !== (abonne as unknown)));
    };
  }

  publier(evenement: Evenement): void {
    this.journaliser(evenement);
    for (const abonne of this.abonnes.get(evenement.type) ?? []) {
      abonne(evenement as EvenementDe<TypeEvenement>);
    }
  }

  private journaliser(e: Evenement): void {
    const etat = this.socle.etat();
    const nom = (id: string) => etat.comptes.find((c) => c.id === id)?.nom ?? 'un utilisateur';
    const routage = ROUTAGE[e.type];
    const id = this.socle.id('evt');
    this.socle.modifier((s) => ({
      ...s,
      journal: [
        { id, date: s.horloge, type: e.type, de: routage.de, vers: routage.vers, texte: decrireEvenement(e, nom) },
        ...s.journal,
      ].slice(0, TAILLE_JOURNAL),
    }));
  }
}
