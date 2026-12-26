import { confirmerDialogue, expect, ouvrirPropre, test } from './outils';

test('fonctionne sous un sous-dossier, y compris au rechargement d\'une page intérieure', async ({ page }) => {
  await ouvrirPropre(page);
  await expect(page.getByText('Maquette, données fictives')).toBeVisible();
  await page.goto('#/professionnels/pro-a');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Patrick Mbuyi');
  await page.goto('#/espace-pro/clients');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('l\'accueil pèse moins de 1 Mo au premier chargement', async ({ page }) => {
  let total = 0;
  page.on('response', async (r) => { try { total += (await r.body()).length; } catch { /* redirection */ } });
  await page.goto('./');
  await page.waitForLoadState('networkidle');
  expect(total).toBeLessThan(1024 * 1024);
});

async function visiteComplete(page: import('@playwright/test').Page, fin: 'Garder la visite' | "Revenir à l'état d'avant") {
  await page.getByTestId('demarrer-visite').click();
  await confirmerDialogue(page, 'Démarrer');
  const panneau = page.getByTestId('visite');
  // 11 étapes depuis l'ajout de la messagerie : discussion avec photo, relance WhatsApp, modification du devis.
  for (let i = 1; i <= 11; i++) {
    await expect(panneau).toContainText(`étape ${i} sur 11`);
    if (i === 2) await expect(page.locator('[data-test="message"] app-photo').first()).toBeVisible();
    if (i === 3) await expect(page.locator('app-photo').first()).toBeVisible();
    if (i === 4) await expect(page.getByTestId('crm-cree')).toBeVisible();
    if (i === 5) await expect(page.getByTestId('whatsapp-message')).toHaveValue(/Pouvez-vous vous connecter pour voir notre discussion/);
    if (i === 6) await expect(page.getByText('Modification demandée').first()).toBeVisible();
    if (i === 7) await expect(page.getByTestId('ancienne-version')).toBeVisible();
    if (i === 9) await expect(page.getByText('Accès refusé').first()).toBeVisible();
    if (i === 10) await expect(page.getByTestId('bouton-reseau')).toContainText('1 en attente');
    if (i === 11) {
      await expect(panneau).toContainText('créé une seule fois');
      await expect(page.getByTestId('lire-conversation')).toBeVisible();
    }
    await panneau.getByTestId('visite-suivant').click();
  }
  await confirmerDialogue(page, fin);
  await expect(panneau).toHaveCount(0);
}

/** Lit le dernier code SMS dans la boîte d'envoi simulée (rôle de MessagePit). */
async function dernierCode(page: import('@playwright/test').Page): Promise<string> {
  await page.getByRole('button', { name: /Boîte d'envoi/ }).click();
  const texte = await page.locator('app-panneau-demo li').first().textContent();
  await page.getByRole('button', { name: 'Fermer le panneau' }).click();
  return /code est (\d{6})/.exec(texte ?? '')?.[1] ?? '';
}

test('inscription et vérification du numéro par code SMS : échec d\'envoi, code faux, bon code', async ({ page }) => {
  await ouvrirPropre(page, '#/compte/inscription');
  await page.getByTestId('bouton-reseau').click();
  await page.getByLabel('Nom et prénom').fill('Jeanne Test');
  await page.locator('#tel').fill('+243 000 000 555');
  await page.locator('#commune').selectOption('Lemba');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByTestId('otp-echec')).toBeVisible();
  await page.getByTestId('bouton-reseau').click();
  await page.getByRole('button', { name: 'Réessayer l\'envoi' }).click();
  await expect(page.getByTestId('otp-echec')).toHaveCount(0);
  const code = await dernierCode(page);
  expect(code).toMatch(/^\d{6}$/);
  await page.getByLabel('Code reçu par SMS').fill('000000');
  await page.getByRole('button', { name: 'Vérifier' }).click();
  await expect(page.getByTestId('otp-erreur')).toContainText('Il vous reste 4 essais');
  await page.getByLabel('Code reçu par SMS').fill(code);
  await page.getByRole('button', { name: 'Vérifier' }).click();
  await expect(page.getByText('Numéro vérifié : votre compte est activé.')).toBeVisible();
});

test('partage WhatsApp simulé, lien public sans compte, lien expiré', async ({ page }) => {
  await ouvrirPropre(page);
  await page.getByRole('button', { name: 'Professionnel A' }).click();
  await page.goto('#/espace-pro/factures/fact-a02');
  await page.getByTestId('partager-whatsapp').click();
  await expect(page.getByTestId('whatsapp-simule')).toBeVisible();
  const apercu = await page.getByTestId('apercu-lien').first().textContent();
  expect(apercu).toContain('Facture');
  expect(apercu).toContain('Patrick Mbuyi');
  expect(apercu).not.toMatch(/FC|USD|Didier/);
  await expect(page.getByTestId('whatsapp-message')).toHaveValue(/Didier Mukendi.*F-/s);
  await page.getByTestId('whatsapp-envoyer').click();
  await page.getByTestId('ouvrir-lien').click();
  await expect(page.getByTestId('document-public')).toBeVisible();
  const lienPublic = page.url();
  await page.getByRole('button', { name: 'Visiteur' }).click();
  await page.goto(lienPublic);
  await page.reload();
  await expect(page.getByTestId('document-public')).toBeVisible();
  await page.goto('#/document/exp1r3d3m0aa');
  await expect(page.getByTestId('lien-expire')).toBeVisible();
});

test('plan schématique simulé : points cliquables, sans requête externe', async ({ page }) => {
  await ouvrirPropre(page, '#/recherche?metier=electricien&commune=Lemba&affichage=plan');
  const points = page.locator('app-plan-kinshasa g.marqueur');
  await expect(points.first()).toBeVisible();
  expect(await points.count()).toBeGreaterThan(1);
  await points.first().click();
  await expect(page).toHaveURL(/#\/professionnels\//);
});

test('aperçu mobile : installation simulée puis application en plein écran', async ({ page }) => {
  await ouvrirPropre(page, '#/apercu-mobile');
  await expect(page.frameLocator('iframe').getByText('Maquette, données fictives')).toBeVisible();
  await page.getByTestId('proposer-installation').click();
  await page.getByTestId('installer').click();
  await page.getByTestId('icone-servisur').click();
  await expect(page.frameLocator('iframe').getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 10_000 });
});

test('balises Open Graph et image d\'aperçu présentes', async ({ page, request }) => {
  const html = await (await request.get('./')).text();
  for (const balise of ['og:title', 'og:description', 'og:url', 'og:image', 'twitter:card']) expect(html).toContain(balise);
  const image = await request.get('images/apercu.png');
  expect(image.status()).toBe(200);
  expect((await image.body()).length).toBeLessThan(100_000);
  await page.goto('./');
});

test('la visite guidée se termine deux fois de suite, avec une réinitialisation entre les deux', async ({ page }) => {
  await ouvrirPropre(page);
  await visiteComplete(page, 'Garder la visite');
  await page.goto('#/professionnels/pro-a');
  await expect(page.getByText('prises encastrées et circuit vérifié').first()).toBeVisible();

  await page.getByRole('button', { name: 'Réinitialiser' }).click();
  await confirmerDialogue(page, 'Réinitialiser');
  await page.goto('#/professionnels/pro-a');
  await expect(page.getByText('prises encastrées et circuit vérifié')).toHaveCount(0);

  await visiteComplete(page, "Revenir à l'état d'avant");
  await page.goto('#/professionnels/pro-a');
  await expect(page.getByText('prises encastrées et circuit vérifié')).toHaveCount(0);
});

test('chaque lien de la page Couverture ouvre un écran existant', async ({ page }) => {
  test.setTimeout(300_000);
  await ouvrirPropre(page, '#/couverture');
  const ouvrirOnglet = async (onglet: string, premier: string) => {
    await page.goto('#/couverture');
    await page.getByRole('tab', { name: onglet }).click();
    await expect(page.getByRole('tabpanel').locator('li').first()).toHaveAttribute('id', premier);
  };
  for (const [onglet, premier] of [['Fonctions (FP)', 'FP1'], ['Règles (R)', 'R1'], ['Attendus (FA)', 'FA1']]) {
    await ouvrirOnglet(onglet, premier);
    const n = await page.getByRole('tabpanel').getByRole('button').count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      await ouvrirOnglet(onglet, premier);
      const bouton = page.getByRole('tabpanel').getByRole('button').nth(i);
      const libelle = (await bouton.textContent())?.trim();
      await bouton.click();
      await expect(page).not.toHaveURL(/couverture$/);
      await expect(page.getByRole('heading', { name: 'Page introuvable' }), libelle).toHaveCount(0);
      await expect(page.getByRole('heading', { level: 1 }).first(), libelle).toBeVisible();
      if (libelle?.startsWith('Pro B ouvre')) await expect(page.getByText('Accès refusé').first()).toBeVisible();
    }
  }
});

test('réseau coupé : la saisie est gardée, l\'action part une seule fois au retour', async ({ page }) => {
  await ouvrirPropre(page);
  await page.getByRole('button', { name: 'Professionnel A' }).click();
  await page.goto('#/espace-pro/clients');
  await expect(page.locator('[data-test="liste-clients"] > li').first()).toBeVisible();
  const avant = await page.locator('[data-test="liste-clients"] > li').count();
  await page.getByTestId('bouton-reseau').click();
  await page.goto('#/espace-pro/clients/nouveau');
  await page.getByLabel('Nom').fill('Client Hors Ligne');
  await page.getByLabel('Téléphone').fill('+243 000 000 777');
  await page.getByLabel('Commune').selectOption('Limete');
  await page.getByRole('checkbox').check();
  await page.getByRole("button", { name: "Ajouter le client" }).click();
  await expect(page.getByTestId('bouton-reseau')).toContainText('1 en attente');
  await page.getByTestId('bouton-reseau').click();
  await page.goto('#/espace-pro/clients');
  await expect(page.locator('[data-test="liste-clients"] > li')).toHaveCount(avant + 1);
  await expect(page.getByText('Client Hors Ligne')).toHaveCount(1);
});

const ECRANS: { nom: string; role: string; chemin: string }[] = [
  { nom: 'accueil', role: 'Visiteur', chemin: '#/' },
  { nom: 'resultats', role: 'Client', chemin: '#/recherche?metier=electricien&commune=Lemba' },
  { nom: 'fiche-pro', role: 'Client', chemin: '#/professionnels/pro-a' },
  { nom: 'tableau-de-bord', role: 'Professionnel A', chemin: '#/espace-pro' },
  { nom: 'planning', role: 'Professionnel A', chemin: '#/espace-pro/planning' },
  { nom: 'devis', role: 'Professionnel A', chemin: '#/espace-pro/devis/devis-a01' },
  { nom: 'admin', role: 'Administrateur', chemin: '#/admin' },
  { nom: 'plan', role: 'Client', chemin: '#/recherche?metier=electricien&commune=Lemba&affichage=plan' },
  { nom: 'partage', role: 'Professionnel A', chemin: '#/espace-pro/partage/devis/devis-a01' },
  { nom: 'activation', role: 'Visiteur', chemin: '#/compte/inscription' },
  { nom: 'apercu-mobile', role: 'Client', chemin: '#/apercu-mobile' },
  { nom: 'couverture', role: 'Client', chemin: '#/couverture' },
  { nom: 'messages', role: 'Client', chemin: '#/messages' },
  { nom: 'conversation', role: 'Client', chemin: '#/messages/conv-cli-1-pro-b' },
  { nom: 'conversation-pro', role: 'Professionnel A', chemin: '#/espace-pro/messages/conv-cli-6-pro-a' },
  { nom: 'relance', role: 'Client', chemin: '#/messages/conv-cli-1-pro-b/relance' },
  { nom: 'mes-documents', role: 'Client', chemin: '#/mes-documents' },
];

for (const largeur of [360, 768, 1440]) {
  test(`captures à ${largeur} px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: largeur === 360 ? 780 : 1000 });
    await ouvrirPropre(page);
    for (const e of ECRANS) {
      const groupe = page.getByRole('group', { name: 'Changer de rôle' });
      if (await groupe.isVisible()) await groupe.getByRole('button', { name: e.role }).click();
      else await page.locator('select[aria-label="Changer de rôle"]').selectOption({ label: e.role });
      await page.goto(e.chemin);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      if (e.nom === 'apercu-mobile') await expect(page.frameLocator('iframe').getByRole('heading', { level: 1 }).first()).toBeVisible();
      const debordement = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(debordement, `${e.nom} déborde à ${largeur} px`).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `e2e/captures/${largeur}-${e.nom}.png`, fullPage: true });
    }
  });
}
