import { PhotoJointe } from '../modeles';
import { PHOTO_OCTETS_MAX } from '../regles/messagerie';

/** Réglages essayés dans l'ordre, du plus fin au plus léger. */
const ESSAIS = [
  { cote: 1024, qualite: 0.72 },
  { cote: 800, qualite: 0.62 },
  { cote: 640, qualite: 0.5 },
  { cote: 480, qualite: 0.45 },
];

/**
 * Réduit et compresse une photo dans le navigateur (JPEG), pour qu'elle tienne dans le stockage local.
 * Renvoie une erreur lisible si l'image ne peut pas être lue.
 */
export async function compresserPhoto(fichier: Blob, id: string): Promise<PhotoJointe | { erreur: string }> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(fichier);
  } catch {
    return { erreur: "Cette photo n'a pas pu être lue." };
  }
  try {
    for (const essai of ESSAIS) {
      const echelle = Math.min(1, essai.cote / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * echelle));
      canvas.height = Math.max(1, Math.round(image.height * echelle));
      const ctx = canvas.getContext('2d');
      if (!ctx) return { erreur: "Cette photo n'a pas pu être préparée." };
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', essai.qualite);
      if (dataUrl.length <= PHOTO_OCTETS_MAX) return { id, source: 'appareil', dataUrl, octets: dataUrl.length };
    }
    return { erreur: 'Cette photo reste trop lourde, même compressée.' };
  } finally {
    image.close();
  }
}
