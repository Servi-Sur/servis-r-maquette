import { Page } from '@playwright/test';
import { confirmerDialogue, expect, ouvrirPropre, test } from './outils';

const TELEPHONE = { width: 360, height: 740 };
const ORDINATEUR = { width: 1366, height: 768 };

/** Liens des menus d'avant la refonte, rôle par rôle : aucun ne doit disparaître. */
const ANCIENS: Record<string, { accueil: string; liens: [string, string][]; deconnexion: boolean }> = {
  Visiteur: { accueil: '#/', deconnexion: false, liens: [['Rechercher', '/'], ['Se connecter', '/compte/connexion'], ['Créer un compte', '/compte/inscription']] },
  Client: {
    accueil: '#/', deconnexion: true,
    liens: [['Rechercher', '/'], ['Messages', '/messages'], ['Mes demandes', '/mes-demandes'], ['Devis et factures', '/mes-documents'], ['Notifications', '/notifications'], ['Mes données', '/compte/mes-donnees']],
  },
  'Professionnel A': {
    accueil: '#/espace-pro', deconnexion: true,
    liens: [
      ['Tableau de bord', '/espace-pro'], ['Messages', '/espace-pro/messages'], ['Demandes reçues', '/espace-pro/demandes'], ['Planning', '/espace-pro/planning'],
      ['Fichier clients', '/espace-pro/clients'], ['Devis et factures', '/espace-pro/devis'], ['Revenus', '/espace-pro/revenus'], ['Ma fiche', '/espace-pro/fiche'],
      ['Vérification', '/espace-pro/verification'], ['Mes avis', '/espace-pro/avis'], ['Notifications', '/espace-pro/notifications'], ['Mes données', '/espace-pro/mes-donnees'], ['Voir la marketplace', '/'],
    ],
  },
  Administrateur: { accueil: '#/admin', deconnexion: true, liens: [['Dossiers à vérifier', '/admin'], ['Signalements', '/admin/signalements'], ['Doublons', '/admin/doublons'], ['Voir la marketplace', '/']] },
};

async function role(page: Page, nom: string) {
  const groupe = page.getByRole('group', { name: 'Changer de rôle' });
  if (await groupe.isVisible()) await groupe.getByRole('button', { name: nom }).click();
  else await page.locator('select[aria-label="Changer de rôle"]').selectOption({ label: nom });
  await expect(page).toHaveURL(nom.startsWith('Prof') ? /#\/espace-pro$/ : nom === 'Administrateur' ? /#\/admin$/ : /#\/$/);
}

const MENUS = 'app-layout-public header, app-layout-espace header, app-layout-espace aside, [data-test="barre-bas"]';

/** Ouvre, s'il le faut, le menu qui contient l'élément cherché, comme le ferait une personne. */
async function atteindre(page: Page, selecteur: string) {
  const cible = page.locator(MENUS).locator(selecteur).filter({ visible: true }).first();
  // Un menu ouvert pendant un changement de page se referme à l'arrivée : on recommence alors.
  await expect(async () => {
    if (await cible.count()) return;
    await page.locator('[data-test="bouton-plus"], [data-test="bouton-compte"], [data-test="bouton-compte-espace"], header button[aria-expanded]').filter({ visible: true }).first().click();
    await expect(cible).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  return cible;
}

for (const [taille, nomTaille] of [[TELEPHONE, 'téléphone'], [ORDINATEUR, 'ordinateur']] as const) {
  for (const [nom, attendu] of Object.entries(ANCIENS)) {
    test(`${nom}, ${nomTaille} : chaque lien des anciens menus reste accessible`, async ({ page }) => {
      await page.setViewportSize(taille);
      await ouvrirPropre(page);
      await role(page, nom);
      for (const [libelle, adresse] of attendu.liens) {
        await page.goto(attendu.accueil);
        const lien = await atteindre(page, `a:not(.marque)[href$="#${adresse}"]`);
        await lien.click();
        await expect(page, libelle).toHaveURL(new RegExp(`#${adresse}$`));
        await expect(page.getByRole('heading', { level: 1 }).first(), libelle).toBeVisible();
      }
      if (attendu.deconnexion) {
        await page.goto(attendu.accueil);
        await (await atteindre(page, 'button:has-text("Se déconnecter")')).click();
        await expect(page).toHaveURL(/#\/$/);
        await (await atteindre(page, 'a[href$="#/compte/connexion"]')).click();
      }
    });
  }
}

for (const [nom, taille, bouton, panneau] of [
  ['Compte', ORDINATEUR, 'bouton-compte', 'menu-compte'],
  ['Plus', TELEPHONE, 'bouton-plus', 'panneau-plus'],
] as const) {
  test(`menu « ${nom} » au clavier : ouverture, Échap, retour au bouton, fermeture en sortant`, async ({ page }) => {
    await page.setViewportSize(taille);
    await ouvrirPropre(page);
    const b = page.getByTestId(bouton);
    const p = page.getByTestId(panneau);
    // Fermé, il montre déjà les notifications non lues.
    await expect(b.locator('.compteur')).toBeVisible();
    await expect(b).toHaveAttribute('aria-expanded', 'false');
    await b.focus();
    await page.keyboard.press('Enter');
    await expect(p).toBeVisible();
    await expect(b).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Tab');
    await expect(p.getByRole('link').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(p).toHaveCount(0);
    await expect(b).toBeFocused();
    await page.keyboard.press('Space');
    await expect(p).toBeVisible();
    await page.keyboard.press('Shift+Tab');
    await expect(p).toHaveCount(0);
    await b.click();
    await expect(p).toBeVisible();
    await page.mouse.click(20, 300);
    await expect(p).toHaveCount(0);
    await b.focus();
    await page.keyboard.press('Enter');
    await expect(p).toBeVisible();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(p).toHaveCount(0);
    await expect(page).not.toHaveURL(/#\/$/);
  });
}

test('menu du compte professionnel au clavier : ouverture, premier lien, Échap, retour au bouton', async ({ page }) => {
  await page.setViewportSize(ORDINATEUR);
  await ouvrirPropre(page);
  await role(page, 'Professionnel A');
  const b = page.getByTestId('bouton-compte-espace');
  const p = page.getByTestId('menu-compte-espace');
  await expect(b.locator('.compteur')).toBeVisible();
  await b.focus();
  await page.keyboard.press('Enter');
  await expect(p).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Tab');
  await expect(p.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(p).toHaveCount(0);
  await expect(b).toBeFocused();
});

test('barre du bas : présente pour le client et le professionnel, aux bonnes largeurs', async ({ page }) => {
  await ouvrirPropre(page);
  const barre = page.getByTestId('barre-bas');
  for (const [nom, limite, entrees] of [['Client', 900, ['Rechercher', 'Messages', 'Demandes', 'Plus']], ['Professionnel A', 1024, ['Accueil', 'Messages', 'Demandes', 'Planning', 'Plus']]] as const) {
    await page.setViewportSize({ width: limite - 1, height: 800 });
    await role(page, nom);
    await expect(barre).toBeVisible();
    await expect(barre.locator('.texte')).toHaveText([...entrees]);
    await expect(barre.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(page.locator('header').getByRole('button', { name: 'Menu' })).toHaveCount(0);
    await page.setViewportSize({ width: limite, height: 800 });
    await expect(barre).toBeHidden();
  }
  await page.setViewportSize(TELEPHONE);
  for (const nom of ['Visiteur', 'Administrateur']) {
    await role(page, nom);
    await expect(barre).toHaveCount(0);
    await expect(page.locator('header').getByRole('button', { name: 'Menu' })).toBeVisible();
  }
});

/** Bas d'un élément, et haut de la barre du bas. */
async function auDessusDeLaBarre(page: Page, selecteur: string, avant?: () => Promise<void>) {
  await expect(async () => {
    await avant?.();
    const [bas, barre] = await page.evaluate((s) => [document.querySelector(s)!.getBoundingClientRect().bottom, document.querySelector('[data-test="barre-bas"]')!.getBoundingClientRect().top], selecteur);
    expect(bas, selecteur).toBeLessThanOrEqual(barre + 0.5);
  }).toPass({ timeout: 5000 });
}

test('la barre du bas ne cache ni la fin de page, ni la saisie, ni les confirmations, ni la visite guidée', async ({ page }) => {
  await page.setViewportSize(TELEPHONE);
  await ouvrirPropre(page);
  const finDePage = () => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  for (const chemin of ['#/', '#/recherche?metier=electricien&commune=Lemba', '#/professionnels/pro-a', '#/mes-documents']) {
    await page.goto(chemin);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    // Le défilement est refait à chaque essai : la page grandit encore juste après son affichage.
    await auDessusDeLaBarre(page, 'footer p', finDePage);
  }
  await page.goto('#/messages/conv-cli-1-pro-b');
  await expect(page.getByTestId('texte-message')).toBeVisible();
  for (const y of [0, 100000]) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await auDessusDeLaBarre(page, '[data-test="saisie-message"]');
  }
  await page.goto('#/composants');
  await page.getByRole('button', { name: 'Montrer une confirmation' }).click();
  await auDessusDeLaBarre(page, 'app-retours .message');
  await role(page, 'Professionnel A');
  await page.goto('#/espace-pro/devis');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await auDessusDeLaBarre(page, 'main details', finDePage);

  await page.getByRole('button', { name: 'Outils' }).click();
  await page.getByTestId('demarrer-visite').click();
  await confirmerDialogue(page, 'Démarrer');
  await expect(page.getByTestId('visite')).toBeVisible();
  await auDessusDeLaBarre(page, '[data-test="visite"]');
});

test('la barre du bas disparaît quand le clavier du téléphone est ouvert et à l\'impression', async ({ page }) => {
  await page.setViewportSize(TELEPHONE);
  await ouvrirPropre(page, '#/messages/conv-cli-1-pro-b');
  const barre = page.getByTestId('barre-bas');
  await expect(barre).toBeVisible();
  await page.getByTestId('texte-message').focus();
  await expect(barre).toBeVisible();
  // Le clavier réduit la hauteur de la page (interactive-widget=resizes-content), sans changer sa largeur.
  await page.setViewportSize({ width: 360, height: 440 });
  await expect(barre).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--hauteur-bas'))).toBe('');
  await page.setViewportSize(TELEPHONE);
  await expect(barre).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(barre).toBeHidden();
});

test('au clavier, l\'élément sélectionné n\'est jamais caché par une barre fixe', async ({ page }) => {
  await page.setViewportSize(TELEPHONE);
  await ouvrirPropre(page, '#/professionnels/pro-a');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.locator('main a').first().focus();
  let vus = 0;
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const e = document.activeElement!;
      if (!e.closest('main')) return null;
      const b = e.getBoundingClientRect();
      return { haut: b.top, bas: b.bottom, demo: document.querySelector('app-barre-demo')!.getBoundingClientRect().bottom, barre: document.querySelector('[data-test="barre-bas"]')!.getBoundingClientRect().top, nom: e.textContent?.trim() };
    });
    if (!r) break;
    vus++;
    expect(r.haut, r.nom).toBeGreaterThanOrEqual(r.demo - 0.5);
    expect(r.bas, r.nom).toBeLessThanOrEqual(r.barre + 0.5);
  }
  expect(vus).toBeGreaterThan(5);
});

test("à l'impression, le devis garde son en-tête et perd les menus", async ({ page }) => {
  await page.setViewportSize(ORDINATEUR);
  await ouvrirPropre(page);
  await role(page, 'Professionnel A');
  await page.goto('./#/espace-pro/documents/devis/devis-a12/apercu');
  await expect(page.locator('.doc-tete').first()).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.doc-tete').first()).toBeVisible();
  await expect(page.locator('app-layout-espace aside')).toBeHidden();
  // Le document garde sa largeur : il ne tombe pas dans la colonne du menu masqué, et aucune colonne n'est coupée.
  expect((await page.locator('.doc-tete').first().boundingBox())!.width).toBeGreaterThan(600);
  expect(await page.locator('main .tableau-conteneur').first().evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
});

test("à l'impression, la facture garde son en-tête et perd les menus", async ({ page }) => {
  await page.setViewportSize(ORDINATEUR);
  await ouvrirPropre(page);
  await role(page, 'Professionnel A');
  await page.goto('./#/espace-pro/devis');
  await page.getByRole('tab', { name: /Factures/ }).click();
  await page.locator('main a[href*="espace-pro/factures/"]').first().click();
  await page.locator('main a[href$="/apercu"]').first().click();
  await expect(page.locator('.doc-tete').first()).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.doc-tete').first()).toBeVisible();
  await expect(page.locator('app-layout-espace aside')).toBeHidden();
  // Le document garde sa largeur : il ne tombe pas dans la colonne du menu masqué, et aucune colonne n'est coupée.
  expect((await page.locator('.doc-tete').first().boundingBox())!.width).toBeGreaterThan(600);
  expect(await page.locator('main .tableau-conteneur').first().evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
});

test('un bouton en cours refuse un second envoi', async ({ page }) => {
  await ouvrirPropre(page, '#/composants');
  const b = page.getByTestId('essai-envoi');
  await b.click();
  await expect(b).toHaveAttribute('aria-busy', 'true');
  await b.click();
  await expect(page.getByTestId('nombre-envois')).toContainText('Envois comptés : 1.');
});
