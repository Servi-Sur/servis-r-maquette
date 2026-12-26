// Vérifie le découpage de l'architecture : marketplace et CRM ne s'importent jamais
// l'un l'autre, et le socle ne dépend d'aucun domaine. Sans dépendance, lancé en CI.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, sep } from 'node:path';

const racine = resolve('src/app');
const INTERDITS = {
  marketplace: ['crm', 'demo', 'shell'],
  crm: ['marketplace', 'demo', 'shell'],
  socle: ['marketplace', 'crm', 'demo', 'shell'],
};

function fichiers(dossier) {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    return statSync(chemin).isDirectory() ? fichiers(chemin) : chemin.endsWith('.ts') ? [chemin] : [];
  });
}

const erreurs = [];
for (const [domaine, interdits] of Object.entries(INTERDITS)) {
  for (const fichier of fichiers(join(racine, domaine))) {
    const source = readFileSync(fichier, 'utf8');
    for (const m of source.matchAll(/(?:import|export)[^'"]*from\s+['"]([^'"]+)['"]/g)) {
      if (!m[1].startsWith('.')) continue;
      const cible = relative(racine, resolve(dirname(fichier), m[1])).split(sep)[0];
      if (interdits.includes(cible)) erreurs.push(`${relative(process.cwd(), fichier)} importe ${m[1]} (${domaine} -> ${cible})`);
    }
  }
}

if (erreurs.length) {
  console.error('Frontières entre domaines non respectées :\n' + erreurs.join('\n'));
  process.exit(1);
}
console.log('Frontières respectées : marketplace et CRM ne s\'importent pas, le socle ne dépend d\'aucun domaine.');
