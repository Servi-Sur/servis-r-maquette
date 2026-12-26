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
  for (let i = 1; i <= 8; i++) {
    await expect(panneau).toContainText(`étape ${i} sur 8`);
    if (i === 4) await expect(page.getByTestId('crm-cree')).toBeVisible();
    await panneau.getByTestId('visite-suivant').click();
  }
  await confirmerDialogue(page, fin);
  await expect(panneau).toHaveCount(0);
}

test('la visite guidée se termine deux fois de suite, avec une réinitialisation entre les deux', async ({ page }) => {
  await ouvrirPropre(page);
  await visiteComplete(page, 'Garder la visite');
  await page.goto('#/professionnels/pro-a');
  await expect(page.getByText('prises remplacées et circuit vérifié').first()).toBeVisible();

  await page.getByRole('button', { name: 'Réinitialiser' }).click();
  await confirmerDialogue(page, 'Réinitialiser');
  await page.goto('#/professionnels/pro-a');
  await expect(page.getByText('prises remplacées et circuit vérifié')).toHaveCount(0);

  await visiteComplete(page, "Revenir à l'état d'avant");
  await page.goto('#/professionnels/pro-a');
  await expect(page.getByText('prises remplacées et circuit vérifié')).toHaveCount(0);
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
  { nom: 'couverture', role: 'Client', chemin: '#/couverture' },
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
      const debordement = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(debordement, `${e.nom} déborde à ${largeur} px`).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `e2e/captures/${largeur}-${e.nom}.png`, fullPage: true });
    }
  });
}
