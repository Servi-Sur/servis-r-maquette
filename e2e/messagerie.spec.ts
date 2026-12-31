import { Page } from '@playwright/test';
import * as zlib from 'node:zlib';
import { confirmerDialogue, expect, ouvrirPropre, test } from './outils';

/** Vraie image PNG (400 × 300), générée ici, pour tester l'envoi d'une photo et sa compression dans le navigateur. */
function creerPng(largeur: number, hauteur: number): Buffer {
  const bloc = (type: string, donnees: Buffer) => {
    const t = Buffer.from(type, 'ascii');
    const longueur = Buffer.alloc(4);
    longueur.writeUInt32BE(donnees.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(Buffer.concat([t, donnees])));
    return Buffer.concat([longueur, t, donnees, crc]);
  };
  const entete = Buffer.alloc(13);
  entete.writeUInt32BE(largeur, 0);
  entete.writeUInt32BE(hauteur, 4);
  entete[8] = 8; // 8 bits par canal
  entete[9] = 2; // RVB
  const lignes = Buffer.alloc((largeur * 3 + 1) * hauteur);
  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      const i = y * (largeur * 3 + 1) + 1 + x * 3;
      lignes[i] = (x * 7) % 256;
      lignes[i + 1] = (y * 5) % 256;
      lignes[i + 2] = 120;
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', entete),
    bloc('IDAT', zlib.deflateSync(lignes)),
    bloc('IEND', Buffer.alloc(0)),
  ]);
}
const PNG = creerPng(400, 300);

async function role(page: Page, nom: string) {
  await page.getByRole('group', { name: 'Changer de rôle' }).getByRole('button', { name: nom }).click();
}

test('parcours complet : premier message avec photo, demande, acceptation, devis modifié, version 2, avis', async ({ page }) => {
  test.setTimeout(180_000);
  await ouvrirPropre(page, '#/professionnels/pro-a');
  await page.getByTestId('contacter').click();
  await expect(page).toHaveURL(/contacter\/pro-a/);

  // Une vraie photo (compressée dans le navigateur) et une illustration d'exemple ; on en retire une.
  await page.getByTestId('fichier-photo').setInputFiles({ name: 'prise.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.locator('[data-test="saisie-message"] app-photo')).toHaveCount(1);
  await page.getByTestId('photos-exemple').click();
  await page.getByTestId('exemple-prise-abimee').click();
  await expect(page.locator('[data-test="saisie-message"] app-photo')).toHaveCount(2);
  await page.getByTestId('retirer-photo').first().click();
  await expect(page.locator('[data-test="saisie-message"] app-photo')).toHaveCount(1);
  await page.getByTestId('texte-message').fill('Bonjour, ma prise du salon a noirci. Vous pouvez passer jeudi ?');
  await page.getByTestId('envoyer-message').click();
  await expect(page).toHaveURL(/messages\/conv-cli-1-pro-a/);
  await expect(page.getByTestId('message').last()).toContainText('ma prise du salon a noirci');
  await expect(page.getByTestId('etat-message').last()).toHaveText('Envoyé');
  // Pas de numéro de Patrick avant l'acceptation (il n'a pas autorisé la relance).
  await expect(page.getByTestId('relance-indisponible')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('000 000 011');

  // Le professionnel voit le message non lu, l'ouvre : il passe à « Lu » côté client.
  await role(page, 'Professionnel A');
  await expect(page.locator('a[href*="espace-pro/messages"] .compteur').first()).toBeVisible();
  await page.goto('#/espace-pro/messages/conv-cli-1-pro-a');
  await page.getByTestId('texte-message').fill('Bonjour Madame, jeudi à 10 h, environ 40 000 FC. Envoyez la demande.');
  await page.getByTestId('envoyer-message').click();
  await role(page, 'Client');
  await page.goto('#/messages/conv-cli-1-pro-a');
  await expect(page.getByTestId('etat-message').first()).toHaveText('Lu');

  // Envoyer ma demande : la photo de la discussion est proposée ; on vérifie avant d'envoyer.
  await page.getByTestId('envoyer-ma-demande').click();
  await expect(page.getByTestId('photos-conversation').locator('input[type=checkbox]')).toBeChecked();
  await page.locator('#besoin').fill('Prise du salon qui a noirci');
  await page.locator('#quartier').fill('Salongo');
  await page.getByTestId('envoyer-demande').click();
  await expect(page.getByTestId('verification-demande')).toContainText('1 reprise(s) de la conversation');
  await page.getByTestId('confirmer-envoi').click();
  await expect(page).toHaveURL(/mes-demandes\/dem-/);
  const demandeId = page.url().split('/').pop()!;

  // Acceptation : fiche et rendez-vous dans le CRM ; devis établi depuis la demande.
  await role(page, 'Professionnel A');
  await page.goto(`#/espace-pro/demandes/${demandeId}`);
  await expect(page.getByTestId('sens-acceptee')).toContainText('prendre la demande et la date');
  await page.getByTestId('accepter').click();
  await expect(page.getByTestId('crm-cree')).toBeVisible();
  await page.getByTestId('etablir-devis').click();
  await page.locator('#objet').fill('Remplacement de la prise');
  await page.locator('#l0').fill('Prise murale');
  await page.locator('#p0').fill('15000');
  await page.getByTestId('envoyer-devis').click();
  await expect(page).toHaveURL(/espace-pro\/devis\/devis-/);
  const devisV1 = page.url().split('/').pop()!;

  // Le client demande une modification : commentaire obligatoire.
  await role(page, 'Client');
  await page.goto(`#/mes-documents?devis=${devisV1}`);
  const carte = page.getByTestId(`document-${devisV1}`);
  await carte.getByTestId('demander-modification').click();
  await carte.getByTestId('envoyer-modification').click();
  await expect(carte.locator('.erreur')).toBeVisible();
  await carte.getByTestId('commentaire-modification').fill('Une prise double, svp.');
  await carte.getByTestId('envoyer-modification').click();
  await expect(carte).toContainText('Modification demandée');

  // Nouvelle version ; l'ancienne reste consultable et ne peut plus être acceptée.
  await role(page, 'Professionnel A');
  await page.goto(`#/espace-pro/devis/${devisV1}`);
  await expect(page.getByTestId('commentaire-modification')).toContainText('Une prise double');
  await page.getByTestId('nouvelle-version').click();
  await expect(page.getByTestId('rappel-modification')).toBeVisible();
  await page.locator('#l0').fill('Prise double');
  await page.getByTestId('envoyer-devis').click();
  await expect(page.locator('h1')).toContainText('version 2');

  await role(page, 'Client');
  await page.goto('#/mes-documents');
  const ancienne = page.getByTestId(`document-${devisV1}`);
  await expect(ancienne.getByTestId('ancienne-version')).toBeVisible();
  await expect(ancienne.getByTestId('accepter-devis')).toHaveCount(0);
  await page.getByTestId(`document-${devisV1}-v2`).getByTestId('accepter-devis').click();
  await confirmerDialogue(page, 'Accepter');

  // Les étapes apparaissent dans le fil ; un appui ouvre l'élément.
  await page.goto('#/messages/conv-cli-1-pro-a');
  for (const t of ['Demande envoyée', 'Demande acceptée', 'Devis envoyé', 'Modification du devis demandée', 'Devis accepté']) {
    await expect(page.getByTestId('etape').filter({ hasText: t }).first()).toBeVisible();
  }
  await page.getByTestId('etape').filter({ hasText: 'Demande acceptée' }).getByRole('link').click();
  await expect(page).toHaveURL(new RegExp(`mes-demandes/${demandeId}`));

  // La date passe, le client confirme et laisse un avis.
  await page.getByRole('button', { name: 'Date du rendez-vous' }).click();
  await page.goto(`#/mes-demandes/${demandeId}`);
  await page.getByTestId('confirmer').click();
  await confirmerDialogue(page, 'Confirmer');
  await page.getByText('5', { exact: true }).click();
  await page.getByRole('button', { name: 'Publier mon avis' }).click();
  await expect(page.getByText('Merci, votre avis est publié.')).toBeVisible();
});

test('une demande envoyée sans discussion préalable fonctionne aussi', async ({ page }) => {
  await ouvrirPropre(page, '#/professionnels/pro-b');
  await page.getByTestId('envoyer-une-demande').click();
  await expect(page.getByTestId('photos-conversation')).toHaveCount(1); // Mireille a déjà envoyé une photo à Grâce
  await page.locator('#besoin').fill('Robinet de la douche qui fuit');
  await page.locator('#quartier').fill('Salongo');
  await page.getByTestId('envoyer-demande').click();
  await page.getByTestId('confirmer-envoi').click();
  await expect(page).toHaveURL(/mes-demandes\/dem-/);

  await ouvrirPropre(page, '#/professionnels/pro-9');
  await page.getByTestId('envoyer-une-demande').click();
  await expect(page.getByTestId('photos-conversation')).toHaveCount(0);
  await page.locator('#besoin').fill('Étagère à fixer au mur');
  await page.locator('#quartier').fill('Salongo');
  await page.getByTestId('envoyer-demande').click();
  await page.getByTestId('confirmer-envoi').click();
  await expect(page).toHaveURL(/mes-demandes\/dem-/);
  await page.getByTestId('voir-conversation').click();
  await expect(page.getByTestId('etape')).toContainText('Demande envoyée');
});

test('un message écrit réseau coupé part une seule fois au retour du réseau', async ({ page }) => {
  await ouvrirPropre(page, '#/messages/conv-cli-1-pro-b');
  await expect(page.getByTestId('message').first()).toBeVisible();
  const avant = await page.getByTestId('message').count();
  await page.getByTestId('bouton-reseau').click();
  await page.getByTestId('texte-message').fill("Mercredi 9 h, c'est parfait.");
  await page.getByTestId('envoyer-message').click();
  await page.getByTestId('envoyer-message').click();
  await expect(page.getByTestId('etat-message').last()).toHaveText('En attente de réseau');
  await expect(page.getByTestId('bouton-reseau')).toContainText('1 en attente');
  await page.reload();
  await expect(page.getByTestId('message')).toHaveCount(avant + 1);
  await page.getByTestId('bouton-reseau').click();
  await expect(page.getByTestId('message')).toHaveCount(avant + 1);
  await expect(page.getByTestId('etat-message').last()).toHaveText('Envoyé');
  await expect(page.getByText("Mercredi 9 h, c'est parfait.")).toHaveCount(1);
});

test('pro B ne peut pas ouvrir une conversation de A ; l\'administrateur ne lit qu\'une conversation signalée', async ({ page }) => {
  await ouvrirPropre(page);
  await role(page, 'Professionnel B');
  await page.goto('#/espace-pro/messages/conv-cli-4-pro-a');
  await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Le quartier est Matonge');
  await page.goto('#/conversation/conv-cli-4-pro-a');
  await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();

  await role(page, 'Administrateur');
  await page.goto('#/admin/conversations/conv-cli-4-pro-a');
  await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Le quartier est Matonge');
  await page.goto('#/messages/conv-cli-4-pro-a');
  await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
  await page.goto('#/admin/signalements/sig-4');
  await page.getByTestId('lire-conversation').click();
  await expect(page.getByText('Envoyez d\'abord 20 dollars')).toBeVisible();
  await expect(page.getByTestId('texte-message')).toHaveCount(0);
});

test('visiteur : invité à se connecter, son message n\'est pas perdu', async ({ page }) => {
  await ouvrirPropre(page);
  await role(page, 'Visiteur');
  await page.goto('#/professionnels/pro-b');
  await page.getByTestId('contacter').click();
  await expect(page.getByTestId('invitation-connexion')).toBeVisible();
  await page.getByTestId('texte-message').fill('Bonjour, vous faites aussi les citernes ?');
  await page.getByTestId('envoyer-message').click();
  await expect(page).toHaveURL(/compte\/connexion/);
  await page.getByRole('button', { name: /Mireille Kabongo/ }).first().click();
  await expect(page).toHaveURL(/messages\/conv-cli-1-pro-b/);
  await expect(page.getByTestId('texte-message')).toHaveValue('Bonjour, vous faites aussi les citernes ?');
});

test('relance WhatsApp : message prérempli, lien qui demande de se connecter, refus pour un étranger', async ({ page }) => {
  await ouvrirPropre(page, '#/messages/conv-cli-1-pro-b');
  await page.getByTestId('relancer-whatsapp').click();
  await expect(page.getByTestId('whatsapp-simule')).toBeVisible();
  await expect(page.getByTestId('whatsapp-message')).toHaveValue(/Pouvez-vous vous connecter pour voir notre discussion \?\n.*#\/conversation\/conv-cli-1-pro-b/);
  await expect(page.getByTestId('apercu-lien')).not.toContainText('fuite');
  await page.getByTestId('whatsapp-message').fill('Bonjour Grâce, je vous ai écrit sur Servisûr.');
  await page.getByTestId('whatsapp-envoyer').click();
  await expect(page.getByTestId('whatsapp-simule')).toContainText('Envoyé');

  await role(page, 'Visiteur');
  await page.goto('#/conversation/conv-cli-1-pro-b');
  await expect(page.getByTestId('lien-connexion')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('fuite');
  await role(page, 'Professionnel A');
  await page.goto('#/conversation/conv-cli-1-pro-b');
  await expect(page.getByRole('heading', { name: 'Accès refusé' })).toBeVisible();
  // Côté Pro A, conversation avec Hervé non acceptée : la relance est indisponible et expliquée.
  await page.goto('#/espace-pro/messages/conv-cli-4-pro-a');
  await expect(page.getByTestId('relance-indisponible')).toContainText("après l'acceptation");
  await expect(page.locator('body')).not.toContainText('000 000 004');
});

test('bloquer : la personne bloquée ne peut plus écrire, et l\'écran l\'explique', async ({ page }) => {
  await ouvrirPropre(page, '#/messages/conv-cli-1-pro-b');
  await page.getByTestId('bloquer').click();
  await confirmerDialogue(page, 'Bloquer');
  await expect(page.getByTestId('ecriture-impossible')).toContainText('Débloquez');
  await role(page, 'Professionnel B');
  await page.goto('#/espace-pro/messages/conv-cli-1-pro-b');
  await expect(page.getByTestId('ecriture-impossible')).toContainText('ne souhaite plus recevoir vos messages');
  await expect(page.getByTestId('texte-message')).toHaveCount(0);
});

test('une sauvegarde d\'une ancienne version repart du jeu de démo sans erreur', async ({ page }) => {
  await ouvrirPropre(page);
  await page.evaluate(() => localStorage.setItem('servisur-maquette.etat', JSON.stringify({ version: 2, donnees: { sequence: 5, tranches: { socle: {}, marketplace: {}, crm: {} } } })));
  await page.reload();
  await expect(page.getByText('Maquette, données fictives').first()).toBeVisible();
  await page.goto('#/messages');
  await expect(page.getByTestId('conversation').first()).toBeVisible();
});
