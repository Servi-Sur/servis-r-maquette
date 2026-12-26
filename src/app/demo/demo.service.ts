import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Crm } from '../crm/services/crm.service';
import { EtatCrmService } from '../crm/etat-crm';
import { Prestations } from '../marketplace/services/prestations.service';
import { Comptes } from '../socle/comptes.service';
import { Horloge } from '../socle/horloge.service';
import { accueilDuRole } from '../socle/pages/connexion.page';
import { Store } from '../socle/store';
import { ajouterHeures, Horodatage } from '../socle/temps';
import { ID_ADMIN, ID_CLIENT_DEMO, ID_PRO_A, ID_PRO_B } from './donnees/personnes';

export type RoleDemo = 'client' | 'proA' | 'proB' | 'admin' | 'visiteur';
export type RoleAffiche = RoleDemo | 'autre';

export const ROLES_DEMO: { code: RoleDemo; libelle: string; compteId: string | null }[] = [
  { code: 'client', libelle: 'Client', compteId: ID_CLIENT_DEMO },
  { code: 'proA', libelle: 'Professionnel A', compteId: ID_PRO_A },
  { code: 'proB', libelle: 'Professionnel B', compteId: ID_PRO_B },
  { code: 'admin', libelle: 'Administrateur', compteId: ID_ADMIN },
  { code: 'visiteur', libelle: 'Visiteur', compteId: null },
];

const CLE_REPLI = 'servisur-maquette.barre-repliee';

/** Commandes de la barre de démo. Ce service connaît tout : il ne sert qu'à la démonstration. */
@Injectable({ providedIn: 'root' })
export class Demo {
  private readonly store = inject(Store);
  private readonly comptes = inject(Comptes);
  private readonly horloge = inject(Horloge);
  private readonly router = inject(Router);
  private readonly crm = inject(Crm);
  private readonly etatCrm = inject(EtatCrmService);
  private readonly prestations = inject(Prestations);

  /** Maquette affichée dans le téléphone de l'aperçu mobile : la barre se réduit à la mention obligatoire. */
  readonly modeCadre = typeof location !== 'undefined' && new URLSearchParams(location.search).has('cadre');
  readonly panneau = signal<'envoi' | 'journal' | null>(null);
  readonly repliee = signal(lireRepli());
  /** Rendez-vous ciblé par « aller à la date du rendez-vous » pendant la visite guidée. */
  readonly rdvCible = signal<Horodatage | null>(null);

  readonly roleCourant = computed<RoleAffiche>(() => {
    const id = this.comptes.courant()?.id ?? null;
    return ROLES_DEMO.find((r) => r.compteId === id)?.code ?? (id ? 'autre' : 'visiteur');
  });

  basculerRepli(): void {
    this.repliee.update((v) => !v);
    try {
      localStorage.setItem(CLE_REPLI, JSON.stringify(this.repliee()));
    } catch {
      // sans importance
    }
  }

  changerRole(role: RoleDemo, naviguer = true): void {
    const r = ROLES_DEMO.find((x) => x.code === role)!;
    this.comptes.connecter(r.compteId);
    if (naviguer) this.router.navigateByUrl(accueilDuRole(this.comptes.role()));
  }

  /** Prochain rendez-vous pertinent pour le rôle affiché. */
  readonly prochainRdv = computed<{ date: Horodatage; libelle: string } | null>(() => {
    const maintenant = this.horloge.maintenant();
    const cible = this.rdvCible();
    if (cible && cible > maintenant) return { date: cible, libelle: 'rendez-vous de la visite' };
    const c = this.comptes.courant();
    if (c?.role === 'client') {
      const p = this.prestations
        .duClient(c.id)
        .filter((x) => x.statut === 'acceptee' && x.datePrevue > maintenant)
        .sort((a, b) => a.datePrevue.localeCompare(b.datePrevue))[0];
      if (p) return { date: p.datePrevue, libelle: `prestation « ${p.besoin} »` };
    }
    const rdvs = this.etatCrm
      .etat()
      .rendezVous.filter((r) => r.statut === 'prevu' && r.date > maintenant && (c?.role !== 'pro' || r.proCompteId === c.id))
      .sort((a, b) => a.date.localeCompare(b.date));
    const r = rdvs[0];
    return r ? { date: r.date, libelle: r.objet } : null;
  });

  /** Avance l'horloge juste après le prochain rendez-vous : la date prévue est alors passée. */
  allerAuRdv(): Horodatage | null {
    const r = this.prochainRdv();
    if (!r) return null;
    const cible = ajouterHeures(r.date, 1);
    this.horloge.allerA(cible);
    return cible;
  }

  reinitialiser(): void {
    this.store.reinitialiser();
    this.crm.derniereIntegration.set(null);
    this.rdvCible.set(null);
    this.panneau.set(null);
    this.crm.verifierRappels();
  }
}

function lireRepli(): boolean {
  try {
    return JSON.parse(localStorage.getItem(CLE_REPLI) ?? 'false') === true;
  } catch {
    return false;
  }
}
