// Base improvements (outposts, teleporter) and prestige ("renaissance").
import type { SaveData } from './save';

export interface StationDef { id: 'outpost' | 'teleport'; name: string; desc: (l: number) => string; base: number; max: number }

export const STATION: StationDef[] = [
  { id: 'outpost', name: 'Avant-postes', base: 3000, max: 3, desc: (l) => `${l} balise${l > 1 ? 's' : ''} par sortie (touche F) : plein de carburant et réparations` },
  { id: 'teleport', name: 'Téléporteur de retour', base: 9000, max: 1, desc: (l) => (l ? 'Installé : touche T, 2,5 s sans être touché pour rentrer' : 'Rentre à la base avec ta cargaison, une fois par sortie') },
];

export const stationCost = (s: StationDef, l: number) => s.base * Math.pow(2.2, l);

/** Cores you would gain by starting over now. */
export function coresAvailable(save: SaveData) {
  return Math.max(0, Math.floor(Math.sqrt((save.lifetime || 0) / 40000)) - (save.cores || 0));
}
