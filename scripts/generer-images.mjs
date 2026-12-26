// Génère les PNG à partir des SVG fournis (logo et icône utilisés tels quels) et l'image d'aperçu Open Graph.
// Usage : node scripts/generer-images.mjs   (utilise Edge installé ; PW_CHANNEL=chrome pour Chrome)
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const racine = process.cwd();
const img = (n) => join(racine, 'public', 'images', n);
const logo = await readFile(img('logo.svg'), 'utf8');
const icone = await readFile(img('icone.svg'), 'utf8');
const police = (await readFile(join(racine, 'src', 'fonts', 'lato-700.woff2'))).toString('base64');
const police4 = (await readFile(join(racine, 'src', 'fonts', 'lato-400.woff2'))).toString('base64');

const navigateur = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await navigateur.newPage();

async function capturer(html, largeur, hauteur, fichier, fond = 'transparent') {
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.setContent(`<!doctype html><html><head><style>
    @font-face { font-family: Lato; font-weight: 700; src: url(data:font/woff2;base64,${police}) format('woff2'); }
    @font-face { font-family: Lato; font-weight: 400; src: url(data:font/woff2;base64,${police4}) format('woff2'); }
    html, body { margin: 0; width: ${largeur}px; height: ${hauteur}px; background: ${fond}; overflow: hidden; font-family: Lato, sans-serif; }
    svg { display: block; width: 100%; height: 100%; }
  </style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: fichier, omitBackground: fond === 'transparent' });
  console.log('écrit', fichier);
}

await capturer(logo, 1274, 380, img('logo.png'));
for (const t of [180, 192, 512]) await capturer(icone, t, t, img(t === 180 ? 'apple-touch-icon.png' : `icone-${t}.png`));
await capturer(icone, 512, 512, img('icone.png'));

await capturer(`
  <div style="box-sizing:border-box;width:1200px;height:630px;padding:70px 80px;display:flex;flex-direction:column;justify-content:space-between;
    background:#fff;border-bottom:18px solid #1D5B47;">
    <div style="width:520px;height:155px">${logo}</div>
    <div>
      <p style="margin:0 0 14px;font-size:50px;font-weight:700;color:#1b2420;line-height:1.15">Marketplace de services et CRM<br>pour les indépendants de Kinshasa</p>
      <p style="margin:0;font-size:30px;color:#5F6B66">Maquette interactive · données fictives</p>
    </div>
  </div>`, 1200, 630, img('apercu.png'), '#ffffff');

await navigateur.close();
