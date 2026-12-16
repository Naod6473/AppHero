// Missions: three at a time, rewarded at the base when completed.
import type { SortieResult } from './game';

export type MissionKind = 'planets' | 'swarms' | 'enemies' | 'boss' | 'dist' | 'haul' | 'cleanBoss' | 'chain' | 'combo';

export interface Mission { id: number; kind: MissionKind; target: number; progress: number; reward: number; desc: string }

/** Per-sortie extra counters coming from the game. */
export interface SortieExtras { swarms: number; cleanBoss: number; chains: number; bestCombo: number }

function make(id: number, level: number): Mission {
  const kinds: MissionKind[] = ['planets', 'swarms', 'enemies', 'dist', 'haul', 'combo', 'chain'];
  if (level >= 2) kinds.push('boss');
  if (level >= 4) kinds.push('cleanBoss');
  const kind = kinds[(Math.random() * kinds.length) | 0];
  const L = 1 + level * 0.35;
  const r = (b: number) => Math.round((b * L) / 50) * 50;
  switch (kind) {
    case 'planets': { const n = Math.round(4 * L); return { id, kind, target: n, progress: 0, reward: r(900), desc: `Détruire ${n} planètes` }; }
    case 'swarms': { const n = Math.max(1, Math.round(1.5 * L)); return { id, kind, target: n, progress: 0, reward: r(1200), desc: `Anéantir ${n} nuée${n > 1 ? 's' : ''}` }; }
    case 'enemies': { const n = Math.round(15 * L); return { id, kind, target: n, progress: 0, reward: r(1000), desc: `Détruire ${n} ennemis` }; }
    case 'boss': return { id, kind, target: 1, progress: 0, reward: r(3000), desc: 'Vaincre un boss' };
    case 'cleanBoss': return { id, kind, target: 1, progress: 0, reward: r(6000), desc: 'Vaincre un boss sans être touché' };
    case 'dist': { const n = Math.round(1200 * L / 100) * 100; return { id, kind, target: n, progress: 0, reward: r(1100), desc: `Atteindre ${n} de distance en une sortie` }; }
    case 'haul': { const n = Math.round(4000 * L / 500) * 500; return { id, kind, target: n, progress: 0, reward: r(1300), desc: `Déposer ${n} pixels en une sortie` }; }
    case 'combo': { const n = Math.min(5, 2 + Math.floor(level / 2)); return { id, kind, target: n, progress: 0, reward: r(900), desc: `Atteindre un combo x${n}` }; }
    case 'chain': return { id, kind, target: 1, progress: 0, reward: r(1400), desc: 'Déclencher une réaction en chaîne (planète instable)' };
  }
}

export function fillMissions(list: Mission[], seq: { n: number }, level: number) {
  while (list.length < 3) {
    let m = make(seq.n++, level);
    for (let k = 0; k < 8 && list.some((x) => x.kind === m.kind); k++) m = make(m.id, level);
    list.push(m);
  }
}

/** Applies a sortie's results; returns the missions completed (already removed from the list). */
export function progressMissions(list: Mission[], r: SortieResult, x: SortieExtras): Mission[] {
  const done: Mission[] = [];
  for (const m of list) {
    switch (m.kind) {
      case 'planets': m.progress += r.planets; break;
      case 'swarms': m.progress += x.swarms; break;
      case 'enemies': m.progress += r.sentinels; break;
      case 'boss': m.progress += r.bosses; break;
      case 'cleanBoss': m.progress += x.cleanBoss; break;
      case 'dist': m.progress = Math.max(m.progress, r.maxDist); break;
      case 'haul': m.progress = Math.max(m.progress, r.deposited); break;
      case 'combo': m.progress = Math.max(m.progress, Math.floor(x.bestCombo * 10) / 10); break;
      case 'chain': m.progress += x.chains; break;
    }
    if (m.progress >= m.target) done.push(m);
  }
  for (const m of done) list.splice(list.indexOf(m), 1);
  return done;
}
