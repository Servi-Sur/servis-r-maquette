/**
 * Utilitaires de date purs. Toute l'application manipule des horodatages
 * locaux au format 'AAAA-MM-JJTHH:mm' fournis par l'horloge simulée,
 * jamais la date réelle du navigateur.
 */
export type Horodatage = string;

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

const deux = (n: number): string => String(n).padStart(2, '0');

export function versDate(h: Horodatage): Date {
  const [jour, heure = '00:00'] = h.split('T');
  const [a, m, j] = jour.split('-').map(Number);
  const [hh, mm] = heure.split(':').map(Number);
  return new Date(a, m - 1, j, hh, mm, 0, 0);
}

export function depuisDate(d: Date): Horodatage {
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}T${deux(d.getHours())}:${deux(d.getMinutes())}`;
}

/** 'AAAA-MM-JJ' */
export function jourDe(h: Horodatage): string {
  return h.slice(0, 10);
}

export function heureDe(h: Horodatage): string {
  return h.slice(11, 16);
}

/** 'AAAA-MM' */
export function moisDe(h: Horodatage): string {
  return h.slice(0, 7);
}

export function ajouterJours(h: Horodatage, n: number): Horodatage {
  const d = versDate(h);
  d.setDate(d.getDate() + n);
  return depuisDate(d);
}

export function ajouterMinutes(h: Horodatage, n: number): Horodatage {
  const d = versDate(h);
  d.setMinutes(d.getMinutes() + n);
  return depuisDate(d);
}

export function ajouterHeures(h: Horodatage, n: number): Horodatage {
  const d = versDate(h);
  d.setHours(d.getHours() + n);
  return depuisDate(d);
}

export function differenceHeures(debut: Horodatage, fin: Horodatage): number {
  return (versDate(fin).getTime() - versDate(debut).getTime()) / 3_600_000;
}

export function differenceJours(debut: Horodatage, fin: Horodatage): number {
  const a = versDate(jourDe(debut) + 'T00:00');
  const b = versDate(jourDe(fin) + 'T00:00');
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export function estWeekend(h: Horodatage): boolean {
  const j = versDate(h).getDay();
  return j === 0 || j === 6;
}

/**
 * Heures ouvrées entre deux instants : on compte les heures des jours du lundi
 * au vendredi (24 h par jour ouvré), samedi et dimanche exclus.
 * Négatif si la fin est avant le début.
 */
export function heuresOuvreesEntre(debut: Horodatage, fin: Horodatage): number {
  if (fin < debut) return -heuresOuvreesEntre(fin, debut);
  let total = 0;
  let curseur = versDate(debut);
  const limite = versDate(fin);
  while (curseur < limite) {
    const minuit = new Date(curseur.getFullYear(), curseur.getMonth(), curseur.getDate() + 1);
    const bout = minuit < limite ? minuit : limite;
    const jour = curseur.getDay();
    if (jour !== 0 && jour !== 6) total += (bout.getTime() - curseur.getTime()) / 3_600_000;
    curseur = bout;
  }
  return total;
}

/** Échéance obtenue en ajoutant n heures ouvrées (week-end exclu). */
export function ajouterHeuresOuvrees(debut: Horodatage, n: number): Horodatage {
  let restant = n * 60;
  let d = versDate(debut);
  while (restant > 0) {
    const jour = d.getDay();
    const minuit = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    if (jour === 0 || jour === 6) {
      d = minuit;
      continue;
    }
    const dispo = (minuit.getTime() - d.getTime()) / 60_000;
    if (dispo >= restant) {
      d = new Date(d.getTime() + restant * 60_000);
      restant = 0;
    } else {
      restant -= dispo;
      d = minuit;
    }
  }
  return depuisDate(d);
}

/** Lundi de la semaine contenant h, à 00:00. */
export function debutSemaine(h: Horodatage): Horodatage {
  const d = versDate(jourDe(h) + 'T00:00');
  const decalage = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - decalage);
  return depuisDate(d);
}

export function formatDate(h: Horodatage): string {
  const d = versDate(h);
  return `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateCourte(h: Horodatage): string {
  const d = versDate(h);
  return `${deux(d.getDate())}/${deux(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatJour(h: Horodatage): string {
  const d = versDate(h);
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}

/** « 10 h 00 », avec des espaces insécables : l'heure ne se coupe pas en fin de ligne. */
export function formatHeure(h: Horodatage): string {
  return heureDe(h).replace(':', '\u00a0h\u00a0');
}

export function formatDateHeure(h: Horodatage): string {
  return `${formatDate(h)} à ${formatHeure(h)}`;
}

export function libelleMois(cleMois: string): string {
  const [a, m] = cleMois.split('-').map(Number);
  return `${MOIS[m - 1]} ${a}`;
}

/** Durée lisible en heures restantes : « 13 h », « 2 j 4 h », « dépassé de 5 h ». */
export function formatDuree(heures: number): string {
  const abs = Math.abs(Math.round(heures));
  const j = Math.floor(abs / 24);
  const h = abs % 24;
  const texte = j > 0 ? `${j} j ${h} h` : `${h} h`;
  return heures < 0 ? `dépassé de ${texte}` : texte;
}

/** Ancienneté lisible depuis une date d'inscription. */
export function formatAnciennete(depuis: Horodatage, maintenant: Horodatage): string {
  const jours = differenceJours(depuis, maintenant);
  if (jours < 30) return jours <= 1 ? 'inscrit cette semaine' : `inscrit depuis ${jours} jours`;
  const mois = Math.floor(jours / 30.44);
  if (mois < 12) return `inscrit depuis ${mois} mois`;
  const ans = Math.floor(mois / 12);
  return ans === 1 ? 'inscrit depuis 1 an' : `inscrit depuis ${ans} ans`;
}
