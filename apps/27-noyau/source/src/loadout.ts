// Ship hulls and weapons the player can buy and pick at the base.

export type ShipId = 'arrow' | 'block' | 'diamond' | 'trident' | 'needle';
export type WeaponId = 'blaster' | 'triple' | 'missile' | 'rail';

export interface ShipDef {
  id: ShipId;
  name: string;
  role: string;
  cost: number;
  shape: number[]; // polygon (triangle fan from the first point), nose along +x
  color: number;
  hp: number; speed: number; dmg: number; fireRate: number; fuel: number; magnet: number; crit: number;
  /** extra side guns firing alongside the main weapon */
  sideGuns: number;
  /** regenerating energy shield: absorbs one hit, recharges in N seconds (0 = none) */
  shieldRegen: number;
  perks: string[];
}

export const SHIPS: ShipDef[] = [
  {
    id: 'arrow', name: 'Flèche', role: 'Équilibré', cost: 0, color: 0xe8194a,
    shape: [7, 0, -5, -5, -2, 0, -5, 5],
    hp: 1, speed: 1, dmg: 1, fireRate: 1, fuel: 1, magnet: 1, crit: 0, sideGuns: 0, shieldRegen: 0,
    perks: ['Aucun point faible'],
  },
  {
    id: 'block', name: 'Bloc', role: 'Bouclier', cost: 2500, color: 0xff5a3a,
    shape: [6, -4, 6, 4, -6, 4, -6, -4],
    hp: 1.6, speed: 0.85, dmg: 1, fireRate: 1, fuel: 1.1, magnet: 1, crit: 0, sideGuns: 0, shieldRegen: 6,
    perks: ['PV +60%', 'Bouclier qui se recharge (6 s)', 'Vitesse -15%'],
  },
  {
    id: 'diamond', name: 'Losange', role: 'Dégâts', cost: 3500, color: 0xff2f7a,
    shape: [8, 0, 0, -4, -6, 0, 0, 4],
    hp: 0.75, speed: 1.05, dmg: 1.45, fireRate: 1, fuel: 1, magnet: 1, crit: 0.08, sideGuns: 0, shieldRegen: 0,
    perks: ['Dégâts +45%', 'Critique +8%', 'PV -25%'],
  },
  {
    id: 'trident', name: 'Trident', role: 'Tir', cost: 5000, color: 0xd81b3c,
    shape: [7, 0, 2, -2, 2, -6, -5, -6, -3, 0, -5, 6, 2, 6, 2, 2],
    hp: 0.9, speed: 0.95, dmg: 1, fireRate: 1.35, fuel: 0.85, magnet: 1, crit: 0, sideGuns: 2, shieldRegen: 0,
    perks: ['Cadence +35%', '2 canons latéraux', 'Carburant -15%'],
  },
  {
    id: 'needle', name: 'Aiguille', role: 'Exploration', cost: 4000, color: 0xff3d5e,
    shape: [10, 0, -5, -3, -3, 0, -5, 3],
    hp: 0.65, speed: 1.3, dmg: 0.9, fireRate: 1, fuel: 1.45, magnet: 1.35, crit: 0, sideGuns: 0, shieldRegen: 0,
    perks: ['Vitesse +30%', 'Carburant +45%', 'Aimant +35%', 'PV -35%'],
  },
];

export interface WeaponDef {
  id: WeaponId;
  name: string;
  cost: number;
  desc: string;
  rate: number; // multiplier on fire rate
  fuel: number; // fuel per shot
}

export const WEAPONS: WeaponDef[] = [
  { id: 'blaster', name: 'Canon', cost: 0, rate: 1, fuel: 0.03, desc: 'Rafale continue de petits projectiles.' },
  { id: 'triple', name: 'Tir triplé', cost: 2000, rate: 0.75, fuel: 0.05, desc: 'Trois projectiles en éventail.' },
  { id: 'missile', name: 'Missiles', cost: 6000, rate: 0.28, fuel: 0.12, desc: 'Tête chercheuse, explosion qui creuse large et touche les groupes.' },
  { id: 'rail', name: 'Perforant', cost: 4500, rate: 0.45, fuel: 0.08, desc: 'Traverse les ennemis et creuse un tunnel dans les planètes.' },
];

export const shipDef = (id: ShipId) => SHIPS.find((s) => s.id === id) ?? SHIPS[0];
export const weaponDef = (id: WeaponId) => WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];

/** Small inline SVG preview of a hull. */
export function shipSvg(s: ShipDef, size = 44) {
  // rotate so the nose points up: (x, y) -> (y, -x)
  const up = [];
  for (let i = 0; i < s.shape.length; i += 2) up.push(`${s.shape[i + 1]},${-s.shape[i]}`);
  const hex = '#' + s.color.toString(16).padStart(6, '0');
  return `<svg viewBox="-11 -11 22 22" width="${size}" height="${size}" shape-rendering="crispEdges"><polygon points="${up.join(' ')}" fill="${hex}"/></svg>`;
}
