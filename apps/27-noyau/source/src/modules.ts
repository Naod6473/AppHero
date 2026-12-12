// Equippable modules (2 slots), bought at the base or found in chest planets.
export type ModuleId = 'drone' | 'rear' | 'pulse' | 'mines';

export interface ModuleDef { id: ModuleId; name: string; desc: string; cost: number }

export const MODULES: ModuleDef[] = [
  { id: 'drone', name: 'Drone allié', cost: 5000, desc: 'Un petit drone tourne autour du vaisseau et tire sur la cible la plus proche.' },
  { id: 'rear', name: 'Tourelle arrière', cost: 4000, desc: 'Tire automatiquement sur les ennemis proches, surtout derrière toi.' },
  { id: 'pulse', name: 'Aimant à impulsion', cost: 3500, desc: 'Toutes les 5 s, aspire les débris dans un grand rayon.' },
  { id: 'mines', name: 'Mines', cost: 4500, desc: 'Dépose une mine toutes les 3,5 s. Elle explose au passage des ennemis.' },
];

export const MODULE_SLOTS = 2;
export const moduleDef = (id: ModuleId) => MODULES.find((m) => m.id === id)!;
