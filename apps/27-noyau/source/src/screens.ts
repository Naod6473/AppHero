// Title, pause, and base (sortie report + upgrade shop) screens, in HTML over the canvas.
import { fmtInt } from './font';
import type { SortieResult } from './game';
import { SaveData } from './save';
import { UPGRADES, upgradeCost } from './upgrades';
import { SHIPS, WEAPONS, shipSvg } from './loadout';
import { MODULES, MODULE_SLOTS } from './modules';
import { STATION, stationCost, coresAvailable } from './station';
import type { Mission } from './missions';

export interface ScreenHandlers {
  play: () => void;
  resume: () => void;
  quit: () => void;
  buy: (id: string) => void;
  loadout: (kind: 'ship' | 'weapon', id: string) => void;
  module: (id: string) => void;
  station: (id: string) => void;
  prestige: () => void;
  settings: () => void;
  reset: () => void;
  click: () => void;
}

export class Screens {
  el: HTMLDivElement;
  constructor(ui: HTMLElement, private save: SaveData, private on: ScreenHandlers) {
    this.el = document.createElement('div');
    this.el.className = 'screen';
    ui.appendChild(this.el);
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  }

  hide() { this.el.className = 'screen'; this.el.innerHTML = ''; }

  private open(cls: string, html: string) {
    this.el.className = 'screen on ' + cls;
    this.el.innerHTML = html;
    this.el.scrollTop = 0;
  }

  private settingsHtml() {
    const s = this.save.settings;
    return `<div class="settings">
      <label>Musique <input type="range" min="0" max="1" step="0.05" value="${s.music}" data-set="music"></label>
      <label>Effets <input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-set="sfx"></label>
      <label class="check"><input type="checkbox" data-set="autoFire" ${s.autoFire ? 'checked' : ''}> Tir automatique (ordinateur)</label>
    </div>`;
  }

  private bindSettings() {
    this.el.querySelectorAll<HTMLInputElement>('[data-set]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const k = inp.dataset.set as 'music' | 'sfx' | 'autoFire';
        if (k === 'autoFire') this.save.settings.autoFire = inp.checked;
        else this.save.settings[k] = parseFloat(inp.value);
        this.on.settings();
      });
    });
  }

  private bind(sel: string, fn: () => void) {
    this.el.querySelectorAll<HTMLElement>(sel).forEach((b) => b.addEventListener('click', () => { this.on.click(); fn(); }));
  }

  title() {
    const b = this.save.best;
    this.open('title', `
      <div class="panel">
        <h1 class="logo"><span>N</span><span>O</span><span>Y</span><span>A</span><span>U</span></h1>
        <p class="tag">Désintègre des planètes, pixel par pixel.</p>
        <button class="btn big" data-act="play">Jouer</button>
        <button class="btn" data-act="hangar">Base : vaisseaux, armes, améliorations</button>
        ${this.settingsHtml()}
        <div class="help">
          <p><b>Ordinateur</b> : ZQSD / WASD / flèches pour piloter, souris pour viser, clic gauche pour tirer, Espace ou clic droit pour esquiver, Maj pour le boost, F pour une balise, T pour le téléporteur, Échap pour la pause. Manette acceptée (LB esquive, LT boost).</p>
          <p><b>Mobile</b> : joystick gauche pour piloter, joystick droit pour tirer et viser, boutons Esquive et Boost. Sans le pouce droit, le tir vise tout seul la cible la plus proche.</p>
          <p>Ramasse les pixels, rentre à la base avant la panne sèche, et améliore ton vaisseau.</p>
        </div>
        ${this.save.sorties ? `<p class="best">Banque ${fmtInt(this.save.bank)} · record ${fmtInt(b.dist)} de distance · ${b.planets} planètes en une sortie</p>` : ''}
        <button class="btn small ghost" data-act="reset">Effacer la sauvegarde</button>
      </div>`);
    this.bind('[data-act=play]', this.on.play);
    this.bind('[data-act=hangar]', () => this.base(null));
    const r = this.el.querySelector<HTMLButtonElement>('[data-act=reset]')!;
    let armed = false;
    r.addEventListener('click', () => {
      if (!armed) { armed = true; r.textContent = 'Sûr ? Clique encore'; return; }
      this.on.reset();
    });
    this.bindSettings();
  }

  pause() {
    this.open('pause', `
      <div class="panel">
        <h2>Pause</h2>
        <button class="btn big" data-act="resume">Reprendre</button>
        ${this.settingsHtml()}
        <button class="btn small ghost" data-act="quit">Abandonner la sortie (perd la moitié des pixels non déposés)</button>
      </div>`);
    this.bind('[data-act=resume]', this.on.resume);
    this.bind('[data-act=quit]', this.on.quit);
    this.bindSettings();
  }

  base(r: SortieResult | null, done: Mission[] = []) {
    const title = !r ? 'Base' : r.ok ? 'Retour à la base' : r.reason === 'fuel' ? 'Échec : panne sèche' : 'Échec : vaisseau détruit';
    const report = r ? `
      <div class="report ${r.ok ? 'ok' : 'ko'}">
        <div><span>Pixels récoltés</span><b>${fmtInt(r.collected)}</b></div>
        ${r.lost ? `<div class="loss"><span>Perdus dans l'échec</span><b>-${fmtInt(r.lost)}</b></div>` : ''}
        <div><span>Déposés à la base</span><b>+${fmtInt(r.deposited)}</b></div>
        <div><span>Planètes détruites</span><b>${r.planets}</b></div>
        <div><span>Ennemis détruits</span><b>${r.sentinels}</b></div>
        ${r.bosses ? `<div><span>Boss vaincus</span><b>${r.bosses}</b></div>` : ''}
        <div><span>Distance maximale</span><b>${fmtInt(r.maxDist)}</b></div>
      </div>` : '';
    this.open('base', `
      <div class="panel wide">
        <h2 class="${r && !r.ok ? 'ko' : ''}">${title}</h2>
        ${report}
        ${done.map((m) => `<div class="mission-done">Mission accomplie : ${m.desc} <b>+${fmtInt(m.reward)}</b></div>`).join('')}
        <div class="bank"><span class="gem"></span>Banque : <b>${fmtInt(this.save.bank)}</b>${this.save.cores ? ` <span class="cores">· ${this.save.cores} noyau${this.save.cores > 1 ? 'x' : ''} (+${this.save.cores * 10}% pixels)</span>` : ''}</div>
        <h3>Missions</h3>
        <div class="missions">${this.save.missions.map((m) => `<div class="mission"><span>${m.desc}</span><span class="prog">${fmtInt(Math.min(m.progress, m.target))} / ${fmtInt(m.target)}</span><b>+${fmtInt(m.reward)}</b></div>`).join('')}</div>
        <h3>Hangar</h3>
        <div class="shop hangar">${SHIPS.map((s) => {
          const owned = this.save.ships.includes(s.id), sel = this.save.ship === s.id;
          const btn = sel ? '<button class="btn buy" disabled>Équipé</button>'
            : owned ? `<button class="btn buy" data-ship="${s.id}">Choisir</button>`
            : `<button class="btn buy" data-ship="${s.id}" ${this.save.bank >= s.cost ? '' : 'disabled'}>${fmtInt(s.cost)}</button>`;
          return `<div class="item ${sel ? 'sel' : ''}">
            <div class="row">${shipSvg(s)}<div><div class="name">${s.name}</div><div class="role">${s.role}</div></div></div>
            <div class="desc">${s.perks.join('<br>')}</div>${btn}</div>`;
        }).join('')}</div>
        <h3>Armes</h3>
        <div class="shop">${WEAPONS.map((w) => {
          const owned = this.save.weapons.includes(w.id), sel = this.save.weapon === w.id;
          const btn = sel ? '<button class="btn buy" disabled>Équipée</button>'
            : owned ? `<button class="btn buy" data-weapon="${w.id}">Choisir</button>`
            : `<button class="btn buy" data-weapon="${w.id}" ${this.save.bank >= w.cost ? '' : 'disabled'}>${fmtInt(w.cost)}</button>`;
          return `<div class="item ${sel ? 'sel' : ''}"><div class="name">${w.name}</div><div class="desc">${w.desc}</div>${btn}</div>`;
        }).join('')}</div>
        <h3>Modules (${this.save.equipped.length}/${MODULE_SLOTS} équipés)</h3>
        <div class="shop">${MODULES.map((m) => {
          const owned = this.save.modules.includes(m.id), eq = this.save.equipped.includes(m.id);
          const btn = eq ? `<button class="btn buy" data-module="${m.id}">Retirer</button>`
            : owned ? `<button class="btn buy" data-module="${m.id}">Équiper</button>`
            : `<button class="btn buy" data-module="${m.id}" ${this.save.bank >= m.cost ? '' : 'disabled'}>${fmtInt(m.cost)}</button>`;
          return `<div class="item ${eq ? 'sel' : ''}"><div class="name">${m.name}</div><div class="desc">${m.desc}</div>${btn}</div>`;
        }).join('')}</div>
        <h3>Station</h3>
        <div class="shop">${STATION.map((st) => {
          const l = this.save.station[st.id], max = l >= st.max, cost = stationCost(st, l);
          return `<div class="item"><div class="name">${st.name}</div>
            <div class="pips">${Array.from({ length: st.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>
            <div class="desc">${st.desc(max ? l : l + 1)}</div>
            <button class="btn buy" data-station="${st.id}" ${!max && this.save.bank >= cost ? '' : 'disabled'}>${max ? 'Max' : fmtInt(cost)}</button></div>`;
        }).join('')}</div>
        <h3>Améliorations</h3>
        <div class="shop">${UPGRADES.map((u) => {
          const l = this.save.levels[u.id];
          const max = l >= u.max;
          const cost = upgradeCost(u, l);
          const can = !max && this.save.bank >= cost;
          return `<div class="item">
            <div class="name">${u.name}</div>
            <div class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div>
            <div class="desc">${u.desc(l)}${max ? '' : ` → ${u.desc(l + 1)}`}</div>
            <button class="btn buy" data-buy="${u.id}" ${can ? '' : 'disabled'}>${max ? 'Max' : fmtInt(cost)}</button>
          </div>`;
        }).join('')}</div>
        <button class="btn big" data-act="play">Nouvelle sortie</button>
        <h3>Renaissance</h3>
        <div class="item prestige">
          <div class="desc">Recommence de zéro (banque, améliorations et station remises à zéro ; vaisseaux, armes et modules gardés) en échange de noyaux : chaque noyau donne +10% de pixels et +4% de dégâts, pour toujours.<br>Total déposé depuis le début : ${fmtInt(this.save.lifetime || 0)}.</div>
          ${coresAvailable(this.save) >= 1
            ? `<button class="btn buy" data-prestige>Renaître : +${coresAvailable(this.save)} noyau${coresAvailable(this.save) > 1 ? 'x' : ''}</button>`
            : `<button class="btn buy" disabled>Prochain noyau à ${fmtInt(40000 * (this.save.cores + 1) ** 2)} déposés</button>`}
        </div>
      </div>`);
    this.el.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) =>
      b.addEventListener('click', () => { this.on.buy(b.dataset.buy!); const st = this.el.scrollTop; this.base(r, done); this.el.scrollTop = st; }));
    const rerender = () => { const st = this.el.scrollTop; this.base(r, done); this.el.scrollTop = st; };
    this.el.querySelectorAll<HTMLButtonElement>('[data-ship]').forEach((b) =>
      b.addEventListener('click', () => { this.on.loadout('ship', b.dataset.ship!); rerender(); }));
    this.el.querySelectorAll<HTMLButtonElement>('[data-module]').forEach((b) =>
      b.addEventListener('click', () => { this.on.module(b.dataset.module!); rerender(); }));
    this.el.querySelectorAll<HTMLButtonElement>('[data-station]').forEach((b) =>
      b.addEventListener('click', () => { this.on.station(b.dataset.station!); rerender(); }));
    const pb = this.el.querySelector<HTMLButtonElement>('[data-prestige]');
    if (pb) {
      let armed = false;
      pb.addEventListener('click', () => {
        if (!armed) { armed = true; pb.textContent = 'Sûr ? Clique encore pour renaître'; return; }
        this.on.prestige();
      });
    }
    this.el.querySelectorAll<HTMLButtonElement>('[data-weapon]').forEach((b) =>
      b.addEventListener('click', () => { this.on.loadout('weapon', b.dataset.weapon!); rerender(); }));
    this.bind('[data-act=play]', this.on.play);
  }
}
