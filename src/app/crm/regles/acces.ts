/**
 * R7, FA8 : cloisonnement. Toute lecture d'une fiche, d'un devis, d'une facture ou d'un rendez-vous
 * passe par ce contrôle : un professionnel ne voit que ce qui lui appartient.
 */
export type Acces<T> = { statut: 'ok'; valeur: T } | { statut: 'refuse' } | { statut: 'introuvable' };

export function lirePourPro<T extends { id: string; proCompteId: string }>(
  elements: readonly T[],
  id: string,
  proCompteId: string | undefined,
): Acces<T> {
  const e = elements.find((x) => x.id === id);
  if (!e) return { statut: 'introuvable' };
  if (!proCompteId || e.proCompteId !== proCompteId) return { statut: 'refuse' };
  return { statut: 'ok', valeur: e };
}

export function filtrerPourPro<T extends { proCompteId: string }>(elements: readonly T[], proCompteId: string | undefined): T[] {
  return proCompteId ? elements.filter((e) => e.proCompteId === proCompteId) : [];
}
