// Progress saved in localStorage.
import type { ShipId, WeaponId } from './loadout';
import type { ModuleId } from './modules';
import type { Mission } from './missions';

export type UpgradeId = 'damage' | 'fireRate' | 'speed' | 'fuel' | 'magnet' | 'crit' | 'armor';

export interface SaveData {
  bank: number;
  levels: Record<UpgradeId, number>;
  best: { dist: number; planets: number; haul: number };
  sorties: number;
  ship: ShipId;
  weapon: WeaponId;
  ships: ShipId[];
  weapons: WeaponId[];
  modules: ModuleId[];
  equipped: ModuleId[];
  station: { outpost: number; teleport: number };
  cores: number;
  lifetime: number;
  missions: Mission[];
  missionSeq: number;
  settings: { music: number; sfx: number; autoFire: boolean };
}

const KEY = 'noyau-save-v1';

export function defaultSave(): SaveData {
  return {
    bank: 0,
    levels: { damage: 0, fireRate: 0, speed: 0, fuel: 0, magnet: 0, crit: 0, armor: 0 },
    best: { dist: 0, planets: 0, haul: 0 },
    sorties: 0,
    ship: 'arrow',
    weapon: 'blaster',
    ships: ['arrow'],
    weapons: ['blaster'],
    modules: [],
    equipped: [],
    station: { outpost: 0, teleport: 0 },
    cores: 0,
    lifetime: 0,
    missions: [],
    missionSeq: 0,
    settings: { music: 0.6, sfx: 0.8, autoFire: false },
  };
}

export function loadSave(): SaveData {
  const d = defaultSave();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const s = JSON.parse(raw);
    return { ...d, ...s, levels: { ...d.levels, ...s.levels }, best: { ...d.best, ...s.best }, station: { ...d.station, ...s.station }, settings: { ...d.settings, ...s.settings } };
  } catch {
    return d;
  }
}

export function writeSave(s: SaveData) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: ignore */ }
}

export function clearSave() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}
