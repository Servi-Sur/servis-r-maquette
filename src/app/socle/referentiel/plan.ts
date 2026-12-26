import { Commune } from './communes';

/**
 * FA6 : plan schématique de Kinshasa pour la maquette. Aucune carte en ligne n'est chargée (pas de tuiles,
 * pas de service de géocodage). Les positions sont approximatives et servent seulement à montrer l'idée.
 * x, y : position sur le plan (0 à 100, ouest vers est ; 0 à 60, nord vers sud).
 * lat, lon : coordonnées approximatives du centre de la commune, pour la position GPS simulée.
 * Nsele et Maluku, très étendues vers l'est, sont rapprochées sur le plan.
 */
export interface PointPlan {
  x: number;
  y: number;
  lat: number;
  lon: number;
}

export const PLAN_COMMUNES: Readonly<Record<Commune, PointPlan>> = {
  Gombe: { x: 33, y: 7, lat: -4.305, lon: 15.305 },
  Barumbu: { x: 41, y: 10, lat: -4.315, lon: 15.325 },
  Lingwala: { x: 34, y: 15, lat: -4.325, lon: 15.300 },
  Kinshasa: { x: 39, y: 17, lat: -4.330, lon: 15.312 },
  Kintambo: { x: 22, y: 15, lat: -4.330, lon: 15.270 },
  Ngaliema: { x: 9, y: 24, lat: -4.365, lon: 15.235 },
  Bandalungwa: { x: 25, y: 25, lat: -4.350, lon: 15.282 },
  'Kasa-Vubu': { x: 32, y: 23, lat: -4.345, lon: 15.300 },
  Kalamu: { x: 39, y: 25, lat: -4.350, lon: 15.318 },
  'Ngiri-Ngiri': { x: 30, y: 30, lat: -4.360, lon: 15.297 },
  Bumbu: { x: 26, y: 36, lat: -4.375, lon: 15.285 },
  Selembao: { x: 17, y: 37, lat: -4.385, lon: 15.265 },
  Makala: { x: 33, y: 37, lat: -4.380, lon: 15.305 },
  Ngaba: { x: 40, y: 37, lat: -4.380, lon: 15.322 },
  Lemba: { x: 46, y: 39, lat: -4.390, lon: 15.330 },
  Limete: { x: 50, y: 24, lat: -4.350, lon: 15.345 },
  Matete: { x: 55, y: 35, lat: -4.380, lon: 15.350 },
  Kisenso: { x: 50, y: 47, lat: -4.410, lon: 15.340 },
  'Mont-Ngafula': { x: 22, y: 52, lat: -4.450, lon: 15.270 },
  Ndjili: { x: 62, y: 36, lat: -4.390, lon: 15.365 },
  Masina: { x: 66, y: 25, lat: -4.375, lon: 15.385 },
  Kimbanseke: { x: 71, y: 46, lat: -4.430, lon: 15.395 },
  Nsele: { x: 84, y: 30, lat: -4.380, lon: 15.500 },
  Maluku: { x: 96, y: 13, lat: -4.200, lon: 15.850 },
};

export interface PositionGps {
  lat: number;
  lon: number;
  precisionMetres: number;
  /** Toujours vrai dans la maquette : aucune position réelle n'est lue. */
  simulee: true;
}

/** Position GPS simulée près du centre de la commune, déterministe pour la démo (aucune géolocalisation réelle). */
export function positionSimulee(commune: Commune, graine: string): PositionGps {
  let h = 2166136261;
  for (const c of graine) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const p = PLAN_COMMUNES[commune];
  const decalLat = ((h % 1000) / 1000 - 0.5) * 0.008;
  const decalLon = (((h >>> 10) % 1000) / 1000 - 0.5) * 0.008;
  return { lat: arrondi(p.lat + decalLat), lon: arrondi(p.lon + decalLon), precisionMetres: 30 + (h % 50), simulee: true };
}

function arrondi(n: number): number {
  return Math.round(n * 100000) / 100000;
}

/** Point du plan le plus proche d'une position (pour l'afficher sur le plan schématique). */
export function pointSurPlan(pos: Pick<PositionGps, 'lat' | 'lon'>, commune: Commune): { x: number; y: number } {
  const c = PLAN_COMMUNES[commune];
  return { x: c.x + (pos.lon - c.lon) * 400, y: c.y - (pos.lat - c.lat) * 400 };
}

export function formatPosition(p: Pick<PositionGps, 'lat' | 'lon'>): string {
  const f = (n: number) => n.toFixed(5).replace('.', ',');
  return `${f(p.lat)} ; ${f(p.lon)}`;
}
