import { defineConfig } from '@playwright/test';

// Vérification dans un vrai navigateur, sur le build servi sous /test-depot/ (comme GitHub Pages).
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4300/test-depot/',
    channel: process.env.PW_CHANNEL ?? 'msedge',
    viewport: { width: 1440, height: 900 },
    locale: 'fr-FR',
    testIdAttribute: 'data-test',
    actionTimeout: 15_000,
  },
  webServer: {
    command: 'node scripts/servir-sous-dossier.mjs',
    url: 'http://localhost:4300/test-depot/',
    reuseExistingServer: true,
  },
});
