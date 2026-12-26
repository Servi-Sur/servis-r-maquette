/** Numéros de la RDC : +243 suivi de 9 chiffres. Stockés sous forme compacte '+243000000001'. */
export function normaliserTelephone(saisie: string): string {
  let chiffres = saisie.replace(/[^\d+]/g, '');
  if (chiffres.startsWith('00243')) chiffres = '+' + chiffres.slice(2);
  if (chiffres.startsWith('243')) chiffres = '+' + chiffres;
  if (chiffres.startsWith('0') && chiffres.length === 10) chiffres = '+243' + chiffres.slice(1);
  return chiffres;
}

export function telephoneValide(saisie: string): boolean {
  return /^\+243\d{9}$/.test(normaliserTelephone(saisie));
}

/** '+243000000001' -> '+243 000 000 001' */
export function formatTelephone(tel: string): string {
  const t = normaliserTelephone(tel);
  if (!/^\+243\d{9}$/.test(t)) return tel;
  return `+243 ${t.slice(4, 7)} ${t.slice(7, 10)} ${t.slice(10, 13)}`;
}

/** Numéro masqué tant que la demande n'est pas acceptée (R2). */
export function masquerTelephone(tel: string): string {
  const f = formatTelephone(tel);
  return f.slice(0, 5) + f.slice(5).replace(/\d/g, '•');
}
