import { expect, Page, test as base } from '@playwright/test';

/** Chaque page note les erreurs de console et les requêtes vers un autre domaine ; le test échoue s'il y en a. */
export const test = base.extend<{ surveillance: { erreurs: string[]; externes: string[] } }>({
  surveillance: [
    async ({ page }, use) => {
      const s = { erreurs: [] as string[], externes: [] as string[] };
      page.on('console', (m) => { if (m.type() === 'error') s.erreurs.push(m.text()); });
      page.on('pageerror', (e) => s.erreurs.push(e.message));
      page.on('request', (r) => {
        const u = new URL(r.url());
        if (!['localhost', '127.0.0.1'].includes(u.hostname) && !['data:', 'blob:'].includes(u.protocol)) s.externes.push(r.url());
      });
      await use(s);
      expect(s.erreurs, 'erreurs de console').toEqual([]);
      expect(s.externes, 'requêtes vers un autre domaine').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function ouvrirPropre(page: Page, chemin = './'): Promise<void> {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.goto(chemin);
  await page.reload();
}

export async function confirmerDialogue(page: Page, bouton: string): Promise<void> {
  const d = page.locator('dialog[open]');
  await expect(d).toBeVisible();
  await d.getByRole('button', { name: bouton, exact: true }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
}
