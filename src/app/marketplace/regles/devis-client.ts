/** R19 : une demande de modification du devis porte un commentaire obligatoire. */
export const COMMENTAIRE_MIN = 5;

export function verifierCommentaire(commentaire: string): string | null {
  return commentaire.trim().length >= COMMENTAIRE_MIN ? null : "Expliquez ce qu'il faut modifier (quelques mots au moins).";
}
