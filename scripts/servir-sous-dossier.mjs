// Sert le build sous /test-depot/, comme GitHub Pages sert un dépôt de projet.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const racine = join(process.cwd(), 'dist', 'servisur-maquette', 'browser');
const prefixe = '/test-depot/';
const port = Number(process.env.PORT ?? 4300);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png' };

createServer(async (req, res) => {
  const chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!chemin.startsWith(prefixe)) { res.writeHead(404).end('Hors du sous-dossier'); return; }
  let fichier = normalize(join(racine, chemin.slice(prefixe.length)));
  if (!fichier.startsWith(racine)) { res.writeHead(403).end(); return; }
  try { if ((await stat(fichier)).isDirectory()) fichier = join(fichier, 'index.html'); } catch { res.writeHead(404).end(); return; }
  try {
    const contenu = await readFile(fichier);
    res.writeHead(200, { 'content-type': types[extname(fichier)] ?? 'application/octet-stream' }).end(contenu);
  } catch { res.writeHead(404).end(); }
}).listen(port, () => console.log(`http://localhost:${port}${prefixe}`));
