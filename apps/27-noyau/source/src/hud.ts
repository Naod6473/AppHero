// Minimal HTML HUD on top of the canvas.
import { fmtInt, fmtShort } from './font';

const h = (tag: string, cls: string, parent: HTMLElement, html = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  parent.appendChild(e);
  return e as HTMLDivElement;
};

export class Hud {
  root: HTMLDivElement;
  private arrow: HTMLDivElement;
  private baseTxt: HTMLDivElement;
  private fuelBar: HTMLDivElement;
  private fuelFill: HTMLDivElement;
  private hpFill: HTMLDivElement;
  private cargo: HTMLDivElement;
  private alertEl: HTMLDivElement;
  private buffs: HTMLDivElement;
  private vignette: HTMLDivElement;
  private alertT = 0;
  private boostFill!: HTMLDivElement;
  private dashDot!: HTMLDivElement;
  private bossEl!: HTMLDivElement;
  private zoneEl!: HTMLDivElement;
  private comboEl!: HTMLDivElement;
  private teleEl!: HTMLDivElement;
  onPauseClick = () => {};

  constructor(ui: HTMLElement) {
    this.root = h('div', 'hud', ui);
    const top = h('div', 'hud-top', this.root);
    this.arrow = h('div', 'hud-arrow', top, '<svg viewBox="0 0 10 12" width="16" height="20" shape-rendering="crispEdges"><path d="M5 0L10 12L5 9L0 12Z" fill="#fff"/></svg>');
    this.baseTxt = h('div', 'hud-base', top, 'BASE 0');
    const bars = h('div', 'hud-bars', top);
    this.fuelBar = h('div', 'bar fuel', bars);
    this.fuelFill = h('div', 'fill', this.fuelBar);
    const hpBar = h('div', 'bar hp', bars);
    this.hpFill = h('div', 'fill', hpBar);
    const meters = h('div', 'hud-meters', bars);
    const bb = h('div', 'bar boost', meters);
    this.boostFill = h('div', 'fill', bb);
    this.dashDot = h('div', 'dash-dot', meters);
    this.zoneEl = h('div', 'hud-zone', top);
    this.comboEl = h('div', 'hud-combo', this.root);
    this.teleEl = h('div', 'hud-tele', this.root, 'Téléportation<div class="bar"><div class="fill"></div></div>');
    this.bossEl = h('div', 'boss-bar', this.root, '<div class="name"></div><div class="bar"><div class="fill"></div></div>');
    this.cargo = h('div', 'hud-cargo', this.root);
    this.buffs = h('div', 'hud-buffs', this.root);
    this.alertEl = h('div', 'hud-alert', this.root);
    this.vignette = h('div', 'hud-vignette', this.root);
    const pause = h('button', 'hud-pause', this.root, '<i></i><i></i>');
    pause.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); this.onPauseClick(); });
    pause.addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true });
  }

  show(v: boolean) { this.root.style.display = v ? '' : 'none'; }

  alert(msg: string, cls = '') {
    this.alertEl.textContent = msg;
    this.alertEl.className = 'hud-alert on ' + cls;
    this.alertT = 2.6;
  }

  update(dt: number, d: {
    baseDist: number; baseAngle: number; fuel: number; hp: number; cargo: number; bank: number;
    hurt: number; buffs: { name: string; t: number }[]; lowFuel: boolean;
    boost: number; dashReady: boolean; boss: { name: string; frac: number } | null;
    combo: number; zone: string; tele: number; extra: string;
  }) {
    this.comboEl.textContent = d.combo > 1.05 ? 'COMBO x' + d.combo.toFixed(1) : '';
    this.zoneEl.textContent = d.zone + (d.extra ? ' · ' + d.extra : '');
    this.teleEl.classList.toggle('on', d.tele > 0);
    if (d.tele > 0) (this.teleEl.querySelector('.fill') as HTMLDivElement).style.width = d.tele * 100 + '%';
    this.boostFill.style.width = d.boost * 100 + '%';
    this.dashDot.classList.toggle('off', !d.dashReady);
    this.bossEl.classList.toggle('on', !!d.boss);
    if (d.boss) {
      (this.bossEl.firstChild as HTMLDivElement).textContent = d.boss.name;
      (this.bossEl.querySelector('.fill') as HTMLDivElement).style.width = Math.max(0, d.boss.frac * 100) + '%';
    }
    this.arrow.style.transform = `rotate(${d.baseAngle + Math.PI / 2}rad)`;
    this.baseTxt.textContent = 'BASE ' + fmtShort(d.baseDist);
    this.fuelFill.style.width = Math.max(0, d.fuel * 100) + '%';
    this.fuelBar.classList.toggle('low', d.lowFuel);
    this.hpFill.style.width = Math.max(0, d.hp * 100) + '%';
    this.cargo.innerHTML = `<div><span class="gem"></span>${fmtInt(d.cargo)}</div><small>banque ${fmtInt(d.bank)}</small>`;
    this.buffs.innerHTML = d.buffs.map((b) => `<div class="buff">${b.name} ${Math.ceil(b.t)}s</div>`).join('');
    this.vignette.style.opacity = String(Math.min(0.6, d.hurt * 1.5));
    if (this.alertT > 0) {
      this.alertT -= dt;
      if (this.alertT <= 0) this.alertEl.className = 'hud-alert';
    }
  }
}
