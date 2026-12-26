import { Devise, LigneDocument } from '../../socle/evenements';
import { Devis, Facture, FicheClient } from '../modeles';
import { totalLignes } from './documents';

/** Ce qu'affiche un document, à l'écran, à l'impression ou par lien public (FA13 : mentions minimales). */
export interface VueDocument {
  titre: 'Devis' | 'Facture';
  numero: string;
  date: string;
  objet: string;
  lignes: LigneDocument[];
  devise: Devise;
  total: number;
  emetteur: { nom: string; telephone: string; commune: string; immatriculation?: string };
  client: { nom: string; telephone: string; commune: string };
  mention: string;
}

export function vueFacture(f: Facture): VueDocument {
  return {
    titre: 'Facture', numero: f.numero, date: f.emiseLe, objet: f.objet, lignes: f.lignes, devise: f.devise, total: f.total,
    emetteur: f.emetteur, client: f.client,
    mention: f.encaisseLe ? 'Facture acquittée.' : 'Paiement directement au professionnel.',
  };
}

export function vueDevis(
  d: Devis,
  pro: { nom: string; telephone: string; commune: string } | undefined,
  fiche: Pick<FicheClient, 'nom' | 'telephone' | 'commune'> | undefined,
  immatriculation: string | undefined,
): VueDocument {
  return {
    titre: 'Devis', numero: d.numero, date: d.envoyeLe ?? d.creeLe, objet: d.objet, lignes: d.lignes, devise: d.devise, total: totalLignes(d.lignes),
    emetteur: { nom: pro?.nom ?? '', telephone: pro?.telephone ?? '', commune: pro?.commune ?? '', immatriculation },
    client: { nom: fiche?.nom ?? '', telephone: fiche?.telephone ?? '', commune: fiche?.commune ?? '' },
    mention: 'Devis valable 30 jours. Bon pour accord : date et signature du client.',
  };
}
