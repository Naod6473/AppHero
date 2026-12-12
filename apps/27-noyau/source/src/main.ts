import './style.css';
import { View } from './view';
import { Input } from './input';
import { Game, BUFF_NAMES, BuffId, SortieResult } from './game';
import { Hud } from './hud';
import { Screens } from './screens';
import { loadSave, writeSave, clearSave, defaultSave, UpgradeId } from './save';
import { UPGRADES, upgradeCost } from './upgrades';
import { Audio } from './audio';
import { SHIPS, WEAPONS, ShipId, WeaponId } from './loadout';
import { BIOME_NAMES } from './universe';
import { MODULES, MODULE_SLOTS, ModuleId } from './modules';
import { fillMissions, progressMissions, Mission } from './missions';
import { STATION, stationCost, coresAvailable } from './station';

type State = 'title' | 'play' | 'pause' | 'base';

async function boot() {
  if (import.meta.env.MODE !== 'web') {
    await Promise.all([import('@fontsource/silkscreen/400.css'), import('@fontsource/silkscreen/700.css')]);
  }
  const view = new View();
  const gameEl = document.getElementById('game')!;
  const ui = document.getElementById('ui')!;
  await view.init(gameEl);
  const input = new Input(gameEl);
  const game = new Game(view, input);
  const hud = new Hud(ui);
  const save = loadSave();
  const audio = new Audio();
  audio.setVolumes(save.settings.music, save.settings.sfx);
  let state: State = 'title';
  let lastResult: SortieResult | null = null;
  let lastMissions: Mission[] = [];
  { const seq = { n: save.missionSeq }; fillMissions(save.missions, seq, 0); save.missionSeq = seq.n; }

  const setState = (s: State) => {
    state = s;
    input.enabled = s === 'play';
    if (s !== 'play') input.releaseAll();
    hud.show(s === 'play' || s === 'pause');
    gameEl.style.cursor = s === 'play' ? 'none' : 'default';
  };

  const screens = new Screens(ui, save, {
    play: () => {
      audio.unlock();
      audio.startMusic();
      screens.hide();
      save.sorties++;
      writeSave(save);
      game.startSortie(save);
      setState('play');
    },
    resume: () => { screens.hide(); setState('play'); },
    quit: () => { screens.hide(); setState('play'); game.endSortie('fuel'); game.endT = 0; },
    buy: (id) => {
      const u = UPGRADES.find((x) => x.id === id)!;
      const l = save.levels[u.id];
      const cost = upgradeCost(u, l);
      if (l >= u.max || save.bank < cost) return;
      save.bank -= cost;
      audio.powerUp();
      save.levels[id as UpgradeId]++;
      writeSave(save);
    },
    module: (id) => {
      const m = MODULES.find((x) => x.id === id)!;
      if (!save.modules.includes(m.id)) {
        if (save.bank < m.cost) return;
        save.bank -= m.cost; save.modules.push(m.id); audio.powerUp();
        if (save.equipped.length < MODULE_SLOTS) save.equipped.push(m.id);
      } else if (save.equipped.includes(m.id)) save.equipped = save.equipped.filter((x) => x !== m.id);
      else { if (save.equipped.length >= MODULE_SLOTS) save.equipped.shift(); save.equipped.push(m.id as ModuleId); }
      audio.click();
      writeSave(save);
    },
    station: (id) => {
      const st = STATION.find((x) => x.id === id)!;
      const l = save.station[st.id];
      const cost = stationCost(st, l);
      if (l >= st.max || save.bank < cost) return;
      save.bank -= cost; save.station[st.id]++;
      audio.powerUp();
      writeSave(save);
    },
    prestige: () => {
      const n = coresAvailable(save);
      if (n < 1) return;
      save.cores += n;
      save.bank = 0;
      for (const k in save.levels) save.levels[k as UpgradeId] = 0;
      save.station = { outpost: 0, teleport: 0 };
      writeSave(save);
      audio.dock();
      screens.base(null, []);
    },
    loadout: (kind, id) => {
      if (kind === 'ship') {
        const d = SHIPS.find((x) => x.id === id)!;
        if (!save.ships.includes(d.id)) { if (save.bank < d.cost) return; save.bank -= d.cost; save.ships.push(d.id); audio.powerUp(); }
        save.ship = d.id as ShipId;
      } else {
        const d = WEAPONS.find((x) => x.id === id)!;
        if (!save.weapons.includes(d.id)) { if (save.bank < d.cost) return; save.bank -= d.cost; save.weapons.push(d.id); audio.powerUp(); }
        save.weapon = d.id as WeaponId;
      }
      audio.click();
      writeSave(save);
    },
    settings: () => {
      writeSave(save);
      game.autoFire = save.settings.autoFire;
      audio.unlock();
      audio.setVolumes(save.settings.music, save.settings.sfx);
    },
    reset: () => {
      clearSave();
      Object.assign(save, defaultSave());
      writeSave(save);
      screens.title();
    },
    click: () => { audio.unlock(); audio.click(); },
  });

  game.onAlert = (m, cls) => { hud.alert(m, cls); if (!cls || cls === 'swarm') audio.alert(); };
  game.onShoot = (w) => audio.shoot(w);
  game.onBoom = () => audio.boom();
  game.onDash = () => audio.dash();
  game.onPulse = () => audio.shield();
  game.onBossAlert = () => audio.bossAlert();
  game.onBoost = () => audio.boostStart();
  game.onHit = (c) => audio.hit(c);
  game.onCritical = () => audio.critical();
  game.onExplode = (n) => audio.explode(n);
  game.onCollect = (n) => audio.collect(n);
  game.onLaserCharge = () => audio.laserCharge();
  game.onLaserFire = () => audio.laserFire();
  game.onEnemyShot = () => audio.enemyShot();
  game.onEnemyDeath = () => audio.enemyDeath();
  game.onDamage = () => audio.damage();
  game.onShieldHit = () => audio.shield();
  game.onShipDestroyed = () => audio.shipDestroyed();
  game.onPowerUp = () => audio.powerUp();
  game.onDock = () => audio.dock();
  game.onEngineOut = () => audio.engineOut();
  hud.onPauseClick = () => input.onPause();
  game.onModuleFound = (_id, bonus) => {
    const missing = MODULES.filter((m) => !save.modules.includes(m.id));
    if (missing.length) {
      const m = missing[(Math.random() * missing.length) | 0];
      save.modules.push(m.id);
      if (save.equipped.length < MODULE_SLOTS) save.equipped.push(m.id);
      writeSave(save);
      hud.alert('Module trouvé : ' + m.name + ' !', 'zone');
    } else {
      game.cargo += bonus;
      hud.alert('Coffre : +' + bonus + ' pixels', 'zone');
    }
  };
  game.onSortieEnd = (r) => {
    lastResult = r;
    save.bank += r.deposited;
    save.lifetime += r.deposited;
    const seq = { n: save.missionSeq };
    fillMissions(save.missions, seq, save.cores + Math.floor(save.sorties / 4));
    lastMissions = progressMissions(save.missions, r, { swarms: game.swarmsKilled, cleanBoss: game.cleanBoss, chains: game.chains, bestCombo: game.bestCombo });
    for (const m of lastMissions) save.bank += m.reward;
    fillMissions(save.missions, seq, save.cores + Math.floor(save.sorties / 4));
    save.missionSeq = seq.n;
    save.best.dist = Math.max(save.best.dist, r.maxDist);
    save.best.planets = Math.max(save.best.planets, r.planets);
    save.best.haul = Math.max(save.best.haul, r.deposited);
    writeSave(save);
    setState('base');
    screens.base(lastResult, lastMissions);
  };
  input.onPause = () => {
    if (state === 'play' && !game.endReason) { setState('pause'); screens.pause(); }
    else if (state === 'pause') { screens.hide(); setState('play'); }
  };
  addEventListener('visibilitychange', () => { if (document.hidden && state === 'play') input.onPause(); });

  setState('title');
  screens.title();
  (window as unknown as Record<string, unknown>).game = game;
  (window as unknown as Record<string, unknown>).dbg = { save, screens, setState, get state() { return state; } };

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    audio.decayCombo(dt);
    if (state === 'play') {
      input.showDeploy = game.outpostsLeft > 0;
      input.showTele = game.canTeleport;
      game.update(dt);
      const s = game.ship;
      hud.update(dt, {
        baseDist: Math.hypot(s.x, s.y), baseAngle: Math.atan2(-s.y, -s.x), fuel: game.fuel / game.stats.maxFuel,
        hp: game.hp / game.maxHp, cargo: game.cargo, bank: save.bank, hurt: game.hurt,
        buffs: (Object.keys(game.buffs) as BuffId[]).filter((k) => game.buffs[k] > 0).map((k) => ({ name: BUFF_NAMES[k], t: game.buffs[k] })),
        lowFuel: game.fuel < game.stats.maxFuel * 0.25,
        boost: game.boostEnergy, dashReady: game.dashCd <= 0,
        combo: game.comboMul, zone: BIOME_NAMES[game.biome], tele: game.teleportT / 2.5,
        extra: [game.outpostsLeft ? `balises ${game.outpostsLeft} (F)` : '', game.canTeleport ? 'téléport (T)' : ''].filter(Boolean).join(' · '),
        boss: game.bosses.current ? { name: game.bosses.current.name, frac: game.bosses.current.hp / game.bosses.current.maxHp } : null,
      });
    } else if (state !== 'pause') {
      game.idle(dt);
    }
    view.beginFrame();
    game.draw();
    view.present();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
boot();
