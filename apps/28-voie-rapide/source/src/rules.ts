// Les règles du score.
//
//   points en continu = distance × (vitesse / 100 km/h) × multiplicateur     ← le gros du score
//   frôlement         = bonus immédiat selon la proximité × vitesse, et surtout le multiplicateur monte
//   le multiplicateur retombe à ×1 si on reste quelques secondes sans frôler (ou si on racle la glissière)
//
// Chaque frôlement donne aussi un peu d'élan (boost) : plus on prend de risques, plus on va vite,
// et plus chaque mètre rapporte.

export type Tier = { id: "frole" | "pres" | "poil"; label: string; gap: number; base: number; up: number; boost: number };

export const TIERS: Tier[] = [
  { id: "poil", label: "AU POIL !", gap: 0.22, base: 400, up: 2, boost: 0.3 },
  { id: "pres", label: "DE PRÈS", gap: 0.45, base: 200, up: 1, boost: 0.2 },
  { id: "frole", label: "FRÔLÉ", gap: 0.78, base: 100, up: 1, boost: 0.12 },
];

export const MAX_MULT = 10;
export const CHAIN_TIME = 3.4;

export type NearResult = { label: string; pts: number; tier: Tier; extra: string };

export class Score {
  score = 0;
  mult = 1;
  chain = 0; // secondes restantes avant de perdre le multiplicateur
  boost = 0; // 0..1
  nears = 0;
  bestMult = 1;
  topKmh = 0;
  private lastSide = 0;
  private lastNearT = -10;
  private slalom = 0;
  private clock = 0;

  reset() {
    this.score = 0;
    this.mult = 1;
    this.chain = 0;
    this.boost = 0;
    this.nears = 0;
    this.bestMult = 1;
    this.topKmh = 0;
    this.lastSide = 0;
    this.lastNearT = -10;
    this.slalom = 0;
    this.clock = 0;
  }

  /** À chaque frame. Retourne true si le combo vient d'être perdu. */
  frame(dt: number, metres: number, kmh: number) {
    this.clock += dt;
    this.score += metres * (kmh / 100) * this.mult * 0.5;
    this.boost = Math.max(0, this.boost - dt * 0.075);
    if (kmh > this.topKmh) this.topKmh = kmh;
    if (this.chain > 0) {
      this.chain -= dt;
      if (this.chain <= 0 && this.mult > 1) {
        this.mult = 1;
        this.slalom = 0;
        return true;
      }
    }
    return false;
  }

  /** Un véhicule vient d'être dépassé à `gap` mètres. Retourne le bonus, ou null si c'était trop large. */
  near(gap: number, side: number, kmh: number): NearResult | null {
    const tier = TIERS.find((t) => gap < t.gap);
    if (!tier || gap < -0.2) return null;
    const since = this.clock - this.lastNearT;
    let extra = "";
    let bonus = 0;
    let up = tier.up;
    if (side === -this.lastSide && since < 0.4) {
      extra = "ENTRE DEUX !";
      bonus = 400;
      up += 1;
    } else if (side === -this.lastSide && since < 2.4) {
      this.slalom++;
      if (this.slalom >= 2) {
        extra = `SLALOM ×${this.slalom}`;
        bonus = 50 * Math.min(this.slalom, 8);
      }
    } else if (since >= 2.4) this.slalom = 0;
    this.mult = Math.min(MAX_MULT, this.mult + up);
    if (this.mult > this.bestMult) this.bestMult = this.mult;
    this.chain = CHAIN_TIME;
    this.boost = Math.min(1, this.boost + tier.boost);
    this.lastSide = side;
    this.lastNearT = this.clock;
    this.nears++;
    const pts = Math.round(((tier.base + bonus) * (kmh / 100)) / 10) * 10;
    this.score += pts;
    return { label: tier.label, pts, tier, extra };
  }

  /** On racle la glissière : le combo saute. */
  scrape() {
    if (this.mult > 1) {
      this.mult = 1;
      this.chain = 0;
      this.slalom = 0;
      return true;
    }
    return false;
  }
}
