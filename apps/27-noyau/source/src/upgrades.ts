// Ship upgrades bought at the base with deposited pixels.
import type { SaveData, UpgradeId } from './save';
import { shipDef } from './loadout';

export interface Stats {
  accel: number; maxSpeed: number; fireRate: number; bulletSpeed: number;
  carveR: number; power: number; dmg: number; crit: number; magnetR: number;
  maxFuel: number; maxHp: number; armor: number;
}

export interface Upgrade { id: UpgradeId; name: string; desc: (l: number) => string; base: number; max: number }

export const UPGRADES: Upgrade[] = [
  { id: 'damage', name: 'Dégâts', base: 300, max: 10, desc: (l) => `Rayon d'impact ${(1.6 + 0.22 * l).toFixed(1)} px` },
  { id: 'fireRate', name: 'Cadence de tir', base: 260, max: 10, desc: (l) => `${(8 + 1.4 * l).toFixed(1)} tirs/s` },
  { id: 'speed', name: 'Moteurs', base: 220, max: 10, desc: (l) => `Vitesse +${l * 9}%` },
  { id: 'fuel', name: 'Réservoir', base: 200, max: 10, desc: (l) => `${140 + 35 * l} carburant` },
  { id: 'magnet', name: 'Aimant', base: 180, max: 10, desc: (l) => `Attraction ${34 + 10 * l} px` },
  { id: 'crit', name: 'Coup critique', base: 350, max: 10, desc: (l) => `${Math.round((0.08 + 0.035 * l) * 100)}% de chance` },
  { id: 'armor', name: 'Résistance', base: 280, max: 10, desc: (l) => `${100 + 15 * l} PV, -${l * 6}% dégâts` },
];

export function upgradeCost(u: Upgrade, level: number) {
  return Math.round((u.base * Math.pow(1.75, level)) / 10) * 10;
}

export function computeStats(save: SaveData): Stats {
  const L = save.levels;
  const sh = shipDef(save.ship ?? 'arrow');
  const spd = (1 + 0.09 * L.speed) * sh.speed;
  return {
    accel: 420 * spd,
    maxSpeed: 115 * spd,
    fireRate: (8 + 1.4 * L.fireRate) * sh.fireRate,
    bulletSpeed: 430 + 10 * L.speed,
    carveR: (1.6 + 0.22 * L.damage) * (sh.dmg > 1 ? 1.15 : 1),
    power: 1 + Math.floor(L.damage / 3) + (sh.dmg > 1.2 ? 1 : 0),
    dmg: (1 + 0.3 * L.damage) * sh.dmg,
    crit: 0.08 + 0.035 * L.crit + sh.crit,
    magnetR: (34 + 10 * L.magnet) * sh.magnet,
    maxFuel: Math.round((140 + 35 * L.fuel) * sh.fuel),
    maxHp: Math.round((100 + 15 * L.armor) * sh.hp),
    armor: 1 - 0.06 * L.armor,
  };
}
