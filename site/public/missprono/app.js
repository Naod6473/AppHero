// Miss Prono (app 25) : pronostics Miss France 2027 entre amis.
// Tout passe par /api/missprono/ (Worker + D1). Le joueur garde son jeton dans ce navigateur.
{
  const API = "/api/missprono";
  const KEY = "mp_token";
  const NAMEKEY = "mp_name";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
  };
  const params = new URLSearchParams(location.search);
  const S = {
    cfg: null, me: null, token: store.get(KEY), tab: "pronos", fmt: 5, drafts: {}, saving: false, skew: 0, saveErr: {}, ctxRoom: null, newCode: null, recover: false,
    room: null, roomCode: null, roomView: null, roomErr: null, openPl: null, boardFmt: 5, board: null, pending: null, busy: false, cardFmt: null,
  };

  const ICON = {
    pronos: '<path d="M12 3l2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8L6.7 19.6l1-6L3.3 9.4l6-.9z"/>',
    salons: '<circle cx="9" cy="9" r="3.2"/><circle cx="17" cy="10" r="2.6"/><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M14.5 15.2c2.6-.5 4.8.8 5.5 3.8"/>',
    bonus: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>',
    classement: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    carte: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 8h6M9 12h6"/>',
  };
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z"/></svg>';

  // ---------------------------------------------------------------- outils
  function sky() {
    let h = "";
    for (let i = 0; i < 40; i++) {
      const s = 4 + Math.random() * 12;
      h += `<span class="st" style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;width:${s}px;height:${s}px;--d:${2 + Math.random() * 3}s;--dl:-${Math.random() * 4}s">${STAR}</span>`;
    }
    for (let i = 0; i < 3; i++) h += `<span class="shoot" style="left:${55 + Math.random() * 45}%;top:${Math.random() * 45}%;--dl:${i * 3 + Math.random() * 2}s"></span>`;
    $("sky").innerHTML = h;
  }
  function toast(m) {
    const t = $("toast");
    t.textContent = m;
    t.hidden = false;
    clearTimeout(toast.h);
    toast.h = setTimeout(() => (t.hidden = true), m.length > 60 ? 3800 : 2200);
  }
  // Copie dans le presse-papiers, avec un repli pour les navigateurs intégrés qui refusent l'API moderne.
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
  async function api(path, opts = {}) {
    const headers = { accept: "application/json" };
    if (S.token) headers["x-mp-token"] = S.token;
    if (opts.body !== undefined) headers["content-type"] = "application/json";
    let res;
    try {
      res = await fetch(API + path, { method: opts.method || "GET", headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
    } catch {
      throw Object.assign(new Error("Pas de réseau pour l'instant, réessaie dans un instant."), { status: 0 });
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && S.token && path !== "/players") {
      S.token = null;
      store.set(KEY, null);
      S.me = null;
    }
    if (!res.ok) throw Object.assign(new Error(data.error || "Oups, réessaie."), { status: res.status });
    return data;
  }
  const cand = (id) => S.cfg.candidates[id];
  const photo = (id) => `photos/${String(id).padStart(2, "0")}.jpg`;
  const ZONES = [
    ["nord", "Nord", ["Nord-Pas-de-Calais", "Picardie", "Normandie", "Île-de-France", "Champagne-Ardenne"]],
    ["est", "Est", ["Alsace", "Lorraine", "Franche-Comté", "Bourgogne", "Rhône-Alpes", "Auvergne"]],
    ["ouest", "Ouest", ["Bretagne", "Pays de la Loire", "Centre-Val de Loire", "Poitou-Charentes", "Limousin", "Aquitaine"]],
    ["sud", "Sud", ["Midi-Pyrénées", "Languedoc", "Roussillon", "Provence", "Côte d'Azur", "Corse"]],
    ["om", "Outre-mer", ["Guadeloupe", "Guyane", "Martinique", "Mayotte", "Nouvelle-Calédonie", "Réunion", "Saint-Martin et Saint-Barthélemy", "Tahiti"]],
  ];
  const zoneOf = (region) => (ZONES.find((z) => z[2].includes(region)) || ["", ""])[0];
  const fold = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const CREDIT = '<p class="small center" style="margin-top:14px">Photos officielles des candidates © Miss France / TF1.</p>';
  // Heure du serveur (le téléphone peut être en avance ou en retard).
  const serverNow = () => Date.now() + S.skew;
  const locked = () => S.cfg && (S.cfg.locked || serverNow() >= Date.parse(S.cfg.lockAt));
  const DRAFT = (f) => `mp_draft_${f}`;
  // Un brouillon peut avoir des places vides (null) : on choisit la place de chaque Miss.
  const filled = (d) => d.filter((x) => x != null).length;
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Snapchat|TikTok|musical_ly|Line\/|LinkedInApp|Twitter/i.test(navigator.userAgent);
  const INAPP_TIP = inApp ? '<p class="note">Pour ne pas perdre ta partie, ouvre ce lien dans Safari ou Chrome (menu ⋯ puis « Ouvrir dans le navigateur »).</p>' : "";
  // Bibliothèques chargées seulement quand on en a besoin (carte de France, QR codes).
  const libs = {};
  function need(src) {
    if (!libs[src]) libs[src] = new Promise((ok, ko) => {
      const el = document.createElement("script");
      el.src = src;
      el.onload = ok;
      el.onerror = () => { delete libs[src]; ko(new Error("Chargement impossible, vérifie ta connexion.")); };
      document.head.appendChild(el);
    });
    return libs[src];
  }
  function needThen(src) {
    need(src).then(() => keep(render)).catch((e) => toast(e.message));
  }
  const res = () => S.cfg?.results || {};
  const roomLink = (code) => `${location.origin}${location.pathname}?salon=${code}`;
  function qrSvg(text) {
    if (!window.qrcode) {
      need("qrcode.js").then(() => { keep(render); if (!$("tele").hidden && tele.draw) tele.draw(); }).catch(() => {});
      return '<p class="small center" style="color:#333">QR code…</p>';
    }
    try {
      const q = qrcode(0, "M");
      q.addData(text);
      q.make();
      return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch {
      return "";
    }
  }
  function status(id) {
    const r = res();
    if (r.final && r.final[0] === id) return "miss";
    if (r.top5) return r.top5.includes(id) ? "in" : "out";
    if (r.top15) return r.top15.includes(id) ? "in" : "out";
    return "";
  }

  // ---------------------------------------------------------------- vues
  function stageBar() {
    const order = ["avant", "top15", "top5", "couronne"];
    const now = order.indexOf(S.cfg?.stage || "avant");
    const live = locked() && now === 0;
    $("stage").innerHTML = [["Avant", 0], ["Top 15", 1], ["Top 5", 2], ["Couronne", 3]]
      .map(([t, k]) => `<span class="${k === now && !live ? "on" : k < now || (live && k === 0) ? "done" : ""}">${t}</span>`).join("");
    let when = "Sam. 12 déc. · 21 h 10 · TF1";
    if (locked()) when = S.cfg.stage === "couronne" ? "C'est fini, bravo à la Miss !" : "En direct sur TF1";
    else {
      const left = Date.parse(S.cfg.lockAt) - serverNow();
      if (left < 24 * 3600e3) {
        const hh = Math.floor(left / 3600e3), mm = Math.floor((left % 3600e3) / 60e3);
        when = `Pronos fermés dans ${hh ? `${hh} h ${String(mm).padStart(2, "0")}` : `${Math.max(1, mm)} min`}`;
      }
    }
    $("when").textContent = when;
  }

  function viewName() {
    const p = S.pending;
    return `${p ? `<div class="box center"><p class="small" style="margin:0">Tu rejoins le salon</p><h2 style="margin:4px 0">${esc(p.name)}</h2><span class="pill">Top ${p.fmt}</span></div>` : `<h2>Qui sera Miss France 2027 ?</h2><p class="sub">Fais ton top 5 avant 21 h 45, défie ta famille dans un salon privé, et grimpe au classement général. Les points tombent pendant l'émission.</p>`}
    <form class="box" id="nameForm"><label for="name">Ton pseudo</label><input type="text" id="name" maxlength="18" autocomplete="nickname" required placeholder="Tonton Bruno" value="${esc(store.get(NAMEKEY) || "")}"><div class="row"><button class="cta" type="submit">${p ? "Rejoindre le salon" : "C'est parti"}</button></div><p class="small" style="margin:0">Ton pseudo apparaît dans les classements. Rien d'autre n'est demandé, et ton navigateur se souvient de toi.</p></form>
    ${S.recover ? `<form class="box" id="recoverForm"><label for="rcode">Ton code de récupération</label><input type="text" id="rcode" class="code-in" maxlength="9" autocomplete="off" placeholder="ABCD-2345" required><div class="row"><button class="cta" type="submit">Retrouver mon compte</button></div></form>` : `<button class="linkbtn" data-recover>Déjà joué sur un autre navigateur ? Retrouver mon compte</button>`}
    ${INAPP_TIP}`;
  }

  function viewPronos() {
    const f = S.fmt;
    const saved = S.me.picks[f];
    let stored = null;
    try { stored = JSON.parse(store.get(DRAFT(f)) || "null"); } catch {}
    if (!Array.isArray(stored) || stored.some((x) => x !== null && (!Number.isInteger(x) || !S.cfg.candidates[x])) || stored.length > f) stored = null;
    const draft = S.drafts[f] ?? stored ?? (saved ? [...saved] : []);
    S.drafts[f] = draft;
    const fmts = S.cfg.formats.length < 2 ? "" : `<div class="fmt">${S.cfg.formats.map((n) => `<button data-fmt="${n}" class="${n === f ? "on" : ""}" aria-pressed="${n === f}"><b>Top ${n}</b><span>${S.me.picks[n] ? "✓ fait" : "à faire"}</span></button>`).join("")}</div>`;
    if (locked()) {
      const sc = S.me.scores[f];
      const list = saved || [];
      return `<h2>Ton top ${f}</h2>${fmts}${saved ? `<p class="sub">Pronostic verrouillé à 21 h 45. ${sc ? `<b style="color:var(--gold)">${sc.pts} pts</b> ${res().final ? "au final." : "pour l'instant."}` : ""}${res().final ? "" : " Les candidates éliminées s'effacent au fil de la soirée."}</p><div class="row"><button class="cta" data-myimg="${f}">Mes pronostics en image</button></div><div class="grid">${list.map((id, i) => cardHtml(id, i, true)).join("")}</div>` : `<p class="sub">Tu n'as pas fait de top ${f} avant 21 h 45. Regarde le classement général, ou un autre format.</p>`}`;
    }
    const k = filled(draft);
    const nextFree = draft.indexOf(null) >= 0 ? draft.indexOf(null) : draft.length;
    const done = k === f;
    const state = S.saveErr[f] ? `<span class="saveerr">Non enregistré</span> <button class="lnk" data-retry>Réessayer</button>` : done ? (saved && saved.join() === draft.join() ? "Enregistré ✓" : "Enregistrement…") : `Place libre : n° <b>${nextFree + 1}</b>`;
    const ctx = S.ctxRoom && S.ctxRoom.fmt === f ? `<div class="note ctx"><span>Tu joues dans « ${esc(S.ctxRoom.name)} » · Top ${S.ctxRoom.fmt}</span><button class="lnk" data-room="${esc(S.ctxRoom.code)}">${done && saved && saved.join() === draft.join() ? "Voir le salon" : "Retour au salon"}</button></div>` : "";
    const codeNote = S.newCode ? `<div class="note">Garde ton code de récupération : <b style="letter-spacing:.08em">${esc(S.newCode)}</b>. Il te permet de retrouver ta partie sur un autre téléphone ou navigateur.<div class="row"><button class="cta" data-copycode="${esc(S.newCode)}">Copier</button><button class="cta ghost" data-dismiss>C'est noté</button></div></div>` : "";
    const keepOld = saved && !done && saved.join() !== draft.join() ? `<p class="small">Ton top ${f} enregistré reste valable tant que tu n'en as pas complété un nouveau.</p>` : "";
    return `${codeNote}${ctx}<h2>Ton pronostic</h2><p class="sub">${S.cfg.formats.length < 2 ? "" : "Choisis un format, puis "}Touche une Miss et choisis sa place, de 1 à ${f}. La n° 1 est ta Miss France.</p>${fmts}
      <div class="bar"><span>${state}</span><span>${k}/${f}</span><button class="lnk" data-clear>Effacer</button></div>
      ${keepOld}${done && saved && saved.join() === draft.join() ? `<div class="row"><button class="cta" data-myimg="${f}">Mes pronostics en image</button></div>` : ""}${k ? `<ol class="mylist">${draft.map((id, i) => id == null ? "" : `<li><button class="lnk" data-c="${id}" aria-label="Changer la place de Miss ${esc(cand(id).region)}"><b>${i + 1}</b> ${esc(cand(id).region)}</button></li>`).join("")}</ol>` : ""}
      <div class="tabs"><button data-view="photos" class="${S.view !== "carte" ? "on" : ""}">Photos</button><button data-view="carte" class="${S.view === "carte" ? "on" : ""}">Carte de France</button></div>
      ${S.view === "carte" ? (window.MP_MAP ? mapHtml(draft) : (needThen("carte.js?v=om"), '<p class="sub center">Chargement de la carte…</p>')) + CREDIT : ""}<div ${S.view === "carte" ? "hidden" : ""}>${filterBar()}<div class="grid" id="grid">${S.cfg.candidates.map((c) => cardHtml(c.id, draft.indexOf(c.id), false)).join("")}</div><p class="sub center" id="none" hidden>Aucune candidate ne correspond.</p>${CREDIT}</div>`;
  }

  function mapHtml(draft) {
    const M = window.MP_MAP;
    if (!M) return "";
    const pick = S.pick ?? null;
    const regs = Object.entries(M.r).map(([id, r]) => {
      const n = draft.indexOf(+id);
      return `<g class="rg ${n >= 0 ? "sel" : ""} ${+id === pick ? "pk" : ""}" data-mp="${id}" role="button" tabindex="0" aria-label="Miss ${esc(cand(+id).region)}"><path class="o" d="${r.d}"/><path class="f" d="${r.d}"/>${n >= 0 ? `<circle cx="${r.x}" cy="${r.y}" r="13"/><text x="${r.x}" y="${r.y + 5}">${n + 1}</text>` : ""}</g>`;
    }).join("");
    const om = Object.entries(M.om || {}).map(([id, r]) => {
      const n = draft.indexOf(+id);
      const [bx, by, bw, bh] = r.b;
      return `<g class="rg ${n >= 0 ? "sel" : ""} ${+id === pick ? "pk" : ""}" data-mp="${id}" role="button" tabindex="0" aria-label="Miss ${esc(cand(+id).region)}"><rect class="box" x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="10"/><path class="o" d="${r.d}"/><path class="f" d="${r.d}"/><text class="lb" x="${bx + bw / 2}" y="${by + bh - 9}">${esc(r.l)}</text>${n >= 0 ? `<circle cx="${r.x}" cy="${r.y}" r="13"/><text x="${r.x}" y="${r.y + 5}">${n + 1}</text>` : ""}</g>`;
    }).join("");
    let panel = `<p class="sub center" style="margin:10px 0 0">Touche une région, en métropole ou en outre-mer, pour voir sa Miss.</p>`;
    if (pick !== null) {
      const c = cand(pick);
      const n = draft.indexOf(pick);
      panel = `<div class="pick" id="pick"><img src="${photo(pick)}" alt="${esc(c.name)}, Miss ${esc(c.region)}" width="300" height="400"><div><p class="small" style="margin:0">Miss ${esc(c.region)}</p><h3 style="margin:2px 0 10px;color:var(--ink)">${esc(c.name)}</h3>${n >= 0 ? `<p style="margin:0 0 10px">Dans ton top, en <b style="color:var(--gold)">n° ${n + 1}</b>.</p><button class="cta ghost" data-c="${pick}">Changer sa place</button>` : `<button class="cta" data-c="${pick}">Choisir sa place</button>`}</div></div>`;
    }
    return `<div class="map"><svg viewBox="0 0 ${M.w} ${M.H || M.h}" role="group" aria-label="Carte des régions et de l'outre-mer">${regs}${om}</svg></div>${panel}`;
  }

  function filterBar() {
    const z = S.zone || "";
    return `<div class="filters"><input type="search" id="q" placeholder="Rechercher un nom ou une région" value="${esc(S.q || "")}" aria-label="Rechercher une candidate" autocomplete="off"><div class="chips">${[["", "Toutes"], ...ZONES.map((x) => [x[0], x[1]]), ["mine", "Mes choix"]].map(([k, l]) => `<button data-zone="${k}" class="${z === k ? "on" : ""}" aria-pressed="${z === k}">${l}</button>`).join("")}</div></div>`;
  }
  // Filtre sans redessiner la page (le champ garde le focus).
  function applyFilter() {
    const grid = $("grid");
    if (!grid) return;
    const q = fold(S.q || "");
    const z = S.zone || "";
    let shown = 0;
    grid.querySelectorAll(".cand").forEach((b) => {
      const c = cand(+b.dataset.c);
      const ok = (!q || fold(`${c.name} ${c.region}`).includes(q)) && (!z || (z === "mine" ? b.classList.contains("sel") : zoneOf(c.region) === z));
      b.hidden = !ok;
      if (ok) shown++;
    });
    $("none").hidden = shown > 0;
  }

  function cardHtml(id, pos, ro) {
    const c = cand(id);
    const st = ro ? status(id) : "";
    const sel = pos >= 0;
    const num = ro ? pos + 1 : sel ? pos + 1 : 0;
    const tag = st === "miss" ? '<span class="tagx">Miss France</span>' : st === "in" ? `<span class="tagx">${res().top5 ? "Top 5" : "Top 15"}</span>` : "";
    return `<button class="cand ${sel || ro ? "sel" : ""} ${st === "out" ? "out" : ""} ${st === "in" || st === "miss" ? "in" : ""}" ${ro ? "disabled" : `data-c="${id}"`} aria-pressed="${sel}" aria-label="${esc(c.name)}, Miss ${esc(c.region)}${num ? `, n° ${num}` : ""}">${tag}${num ? `<span class="num ${num === 1 ? "crown" : ""}">${num}</span>` : ""}<span class="ph"><img src="${photo(id)}" alt="" loading="lazy" width="300" height="400"><span class="sash">${esc(c.region)}</span></span><span class="nm">${esc(c.name)}</span></button>`;
  }

  function viewSalons() {
    if (S.roomCode) return viewRoom();
    const rooms = S.me.rooms || [];
    return `<h2>Les salons</h2><p class="sub">Un salon, c'est ta famille ou tes amis : un code, un classement rien qu'à vous, et des paris bonus validés par l'hôte.</p>
      ${rooms.length ? rooms.map((r) => `<button class="room" data-room="${esc(r.code)}"><b>${esc(r.name)}</b><small>Top ${r.fmt}${r.host ? " · hôte" : ""}</small></button>`).join("") : ""}
      <form class="box" id="joinForm"><label for="code">Rejoindre avec un code</label><div class="row" style="margin:0"><input class="code-in" type="text" id="code" maxlength="5" autocomplete="off" placeholder="ABCDE" required><button class="cta" type="submit" style="flex:0 0 auto;width:auto">Entrer</button></div></form>
      <form class="box" id="roomForm"><label for="rname">Créer un salon</label><input type="text" id="rname" maxlength="30" placeholder="La famille Martin">${S.cfg.formats.length < 2 ? '<div style="height:10px"></div>' : `<p class="small" style="margin:10px 0 6px">Format du salon</p><div class="fmt" id="rfmt">${S.cfg.formats.map((n) => `<button type="button" data-rf="${n}" class="${n === (S.newFmt || S.cfg.formats[0]) ? "on" : ""}"><b>Top ${n}</b></button>`).join("")}</div>`}<button class="cta" type="submit" ${locked() ? "disabled" : ""}>Créer et inviter</button>${locked() ? '<p class="small">L\'émission a commencé : place au direct.</p>' : ""}</form>`;
  }

  function viewRoom() {
    const v = S.roomView;
    if (!v) return S.roomErr ? `<button class="lnk" data-back>← Mes salons</button><p class="sub" style="margin-top:12px">${esc(S.roomErr)}</p><button class="cta" data-room="${esc(S.roomCode)}">Réessayer</button>` : `<p class="sub">Chargement du salon…</p>`;
    const lk = locked();
    const mine = S.me.picks[v.fmt];
    const link = roomLink(v.code);
    const outcome = v.outcome || {};
    const bets = S.me.bets || {};
    const ready = v.players.filter((p) => p.ready).length;
    const nb = v.players.length;
    const short = (p) => p.picks.slice(0, 3).map((id, k) => `${k + 1}. ${esc(cand(id).region)}`).join(" · ") + (p.picks.length > 3 ? " …" : "");
    const rows = v.players.map((p, i) => {
      const key = `${p.name}|${p.host ? 1 : 0}`;
      const open = !!p.picks && S.openPl === key;
      const sub = p.picks ? (open ? (lk ? `Pronostic ${p.prono} pts · bonus ${p.bonus} pts` : "Ton pronostic") : short(p)) : p.ready ? "Prono prêt, caché jusqu'à 21 h 45" : lk ? `Pas de top ${v.fmt}` : "Pas encore de prono";
      const inner = `<span class="n">${lk ? rankOf(v.players, i) : p.ready ? "✓" : "…"}</span><span class="w">${esc(p.name)}${p.host ? ' <span title="Hôte du salon">✦</span>' : ""}<small>${sub}</small></span>${lk ? `<span class="p">${p.pts} pts</span>` : ""}${p.picks ? `<span class="chev" aria-hidden="true">${open ? "▴" : "▾"}</span>` : ""}`;
      if (!p.picks) return `<div class="rank ${p.me ? "me" : ""}">${inner}</div>`;
      return `<button class="rank ${p.me ? "me" : ""}" data-pl="${esc(key)}" aria-expanded="${open}">${inner}</button>${open ? `<ol class="plist">${p.picks.map((id, k) => `<li class="${lk ? status(id) : ""}"><b>${k + 1}</b> ${esc(cand(id).region)}</li>`).join("")}</ol>` : ""}`;
    }).join("");
    const myBets = S.cfg.bonus.filter((b) => typeof bets[b.id] === "boolean").length;
    const bonus = lk
      ? `<p class="sub">${v.isHost ? "Tu es l'hôte : coche ce qui arrive pendant l'émission, les points tombent chez tout le monde." : "L'hôte du salon valide ce qui arrive pendant l'émission."}</p>
      ${S.cfg.bonus.map((b) => {
        const o = outcome[b.id];
        const my = bets[b.id];
        const mineTxt = typeof my !== "boolean" ? "" : ` · tu as dit ${my ? "oui" : "non"}${o === undefined ? "" : o === my ? ` : +${b.pts}` : " : raté"}`;
        return `<div class="bet"><p>${esc(b.label)}</p><div class="m">${b.pts} pts · ${o === true ? "C'est arrivé !" : o === false ? "Ce n'est pas arrivé" : "En attente"}${mineTxt}</div>${v.isHost ? `<div class="yn"><button class="${o === true ? "on" : ""}" data-out="${b.id}" data-v="1" aria-pressed="${o === true}">C'est arrivé</button><button class="no ${o === false ? "on" : ""}" data-out="${b.id}" data-v="0" aria-pressed="${o === false}">Non</button>${o !== undefined ? `<button class="undo" data-out="${b.id}" data-v="" aria-label="Annuler la validation">↺</button>` : ""}</div>` : ""}</div>`;
      }).join("")}`
      : `<p class="sub">${v.isHost ? "Tu es l'hôte : à partir de 21 h 45, tu cocheras ici ce qui arrive pendant l'émission, et les points tomberont chez tout le monde." : "À partir de 21 h 45, l'hôte du salon validera ici ce qui arrive pendant l'émission."} Les paris se font avant, dans l'onglet Bonus.</p>
      <div class="row"><button class="cta ghost" data-tab="bonus">${myBets ? `Mes paris bonus (${myBets}/${S.cfg.bonus.length})` : "Faire mes paris bonus"}</button></div>`;
    return `<button class="lnk" data-back>← Mes salons</button><h2 style="margin-top:12px">${esc(v.name)}</h2><p class="sub">Top ${v.fmt} · ${nb} joueur${nb > 1 ? "s" : ""}${v.isHost ? " · tu es l'hôte" : ""}${lk ? ` · code ${esc(v.code)}` : ""}</p>
      ${!mine && !lk ? `<div class="box"><p style="margin:0 0 10px">Il te manque ton top ${v.fmt} pour ce salon.</p><button class="cta" data-dofmt="${v.fmt}">Faire mon top ${v.fmt}</button></div>` : ""}
      ${!mine && lk ? `<p class="note">Tu n'as pas fait de top ${v.fmt} avant 21 h 45. Tu peux suivre le classement du salon, et tes paris bonus comptent quand même.</p>` : ""}
      ${!lk ? `<div class="box center"><p class="small" style="margin:0">Flashe pour rejoindre, ou tape le code</p><div class="qr">${qrSvg(link)}</div><div class="bigcode">${esc(v.code)}</div><div class="row"><button class="cta" data-share>Inviter</button><button class="cta ghost" data-tele>Mode télé</button></div></div>` : `<div class="row"><button class="cta ghost" data-tele>Mode télé</button></div>`}
      <h3>${lk ? "Classement du salon" : "Les joueurs du salon"}</h3>${lk ? "" : `<p class="sub">${ready} prono${ready > 1 ? "s" : ""} prêt${ready > 1 ? "s" : ""} sur ${nb}. Les tops restent cachés jusqu'à 21 h 45.</p>`}${rows}
      <h3>Paris bonus du salon</h3>${bonus}
      <div class="row"><button class="cta ghost" data-leave>Quitter ce salon</button></div>`;
  }

  // Ex aequo : même rang pour les mêmes points.
  function rankOf(list, i) {
    let r = i;
    while (r > 0 && list[r - 1].pts === list[i].pts) r--;
    return r + 1;
  }

  function viewBonus() {
    const bets = S.me.bets || {};
    const ro = locked();
    return `<h2>Paris bonus</h2><p class="sub">Ce qui va se passer ce soir, à parier avant 21 h 45. Dans chaque salon, l'hôte valide en direct et les points s'ajoutent à ton score du salon.</p>
      ${S.cfg.bonus.map((b) => `<div class="bet"><p>${esc(b.label)}</p><div class="m">${b.pts} pts si tu as raison</div><div class="yn"><button class="${bets[b.id] === true ? "on" : ""}" ${ro ? "disabled" : `data-bet="${b.id}" data-v="1"`}>Oui</button><button class="no ${bets[b.id] === false ? "on" : ""}" ${ro ? "disabled" : `data-bet="${b.id}" data-v="0"`}>Non</button></div></div>`).join("")}`;
  }

  function viewBoard() {
    const B = S.board;
    const f = S.boardFmt;
    const tabs = S.cfg.formats.length < 2 ? "" : `<div class="tabs">${S.cfg.formats.map((n) => `<button data-bf="${n}" class="${n === f ? "on" : ""}">Top ${n}</button>`).join("")}</div>`;
    if (!B || B.fmt !== f) return `<h2>Classement général</h2>${tabs}<p class="sub">Chargement…</p>`;
    const P = S.cfg.points;
    return `<h2>Classement général</h2>${tabs}<p class="sub">Tous les joueurs de Miss Prono · ${B.total} pronostic${B.total > 1 ? "s" : ""} top ${f}. ${P.top15} pts par candidate dans le top 15, ${P.top5} de plus dans le top 5, ${P.miss} pour la bonne Miss France, ${P.place} par dauphine bien placée.</p>
      ${B.favorites.length ? `<h3>${res().final ? "Ce que les joueurs avaient pronostiqué" : "La projection : qui va gagner ?"}</h3>${B.favorites.slice(0, 6).map((x) => `<div class="fav"><span class="l">${esc(cand(x.id).region)}</span><span class="t"><span class="f" style="width:${Math.max(3, x.pct)}%"></span></span><span class="pc">${x.pct} %</span></div>`).join("")}` : ""}
      <h3>Les meilleurs pronostiqueurs</h3>${B.top.length ? B.top.map((r) => `<div class="rank ${r.k === S.me.k ? "me" : ""}"><span class="n">${r.rank}</span><span class="w">${esc(r.name)}</span><span class="p">${r.pts} pts</span></div>`).join("") : `<p class="sub">Personne encore. Sois le premier !</p>`}`;
  }

  function viewCard() {
    const fmts = S.cfg.formats.filter((n) => S.me.picks[n]);
    if (!fmts.length) return `<h2>Ma carte</h2><p class="sub">Fais d'abord un pronostic, puis reviens ici pour le partager.</p><button class="cta" data-tab="pronos">Faire mon pronostic</button>`;
    if (!fmts.includes(S.cardFmt)) S.cardFmt = fmts.includes(S.fmt) ? S.fmt : fmts[0];
    return `<h2>Ma carte</h2><p class="sub">${locked() ? "Ton pronostic et tes points, à partager." : "Poste-la avant 21 h 45 : comme ça, tu auras des preuves."}</p>
      ${fmts.length < 2 ? "" : `<div class="tabs">${fmts.map((n) => `<button data-cf="${n}" class="${n === S.cardFmt ? "on" : ""}">Top ${n}</button>`).join("")}</div>`}
      <img class="cardprev" id="cardImg" alt="Ma carte Miss Prono">
      <div class="row"><button class="cta" data-sharecard>Partager</button><a class="cta ghost" id="cardDl" download="miss-prono-top${S.cardFmt}.png">Enregistrer</a></div>
      <p class="small center">Sur téléphone, tu peux aussi appuyer longtemps sur l'image puis « Enregistrer dans Photos ».</p>`;
  }

  // ---------------------------------------------------------------- carte à partager (1080×1920)
  async function drawCard() {
    const img = $("cardImg");
    if (!img) return;
    const f = S.cardFmt;
    const picks = S.me.picks[f] || [];
    await Promise.all(["800 80px 'Playfair Display'", "italic 600 40px 'Playfair Display'", "600 40px Lora"].map((x) => document.fonts.load(x).catch(() => {})));
    const W = 1080, H = 1920;
    const cv = document.createElement("canvas");
    cv.width = W;
    cv.height = H;
    const g = cv.getContext("2d");
    const bg = g.createRadialGradient(W / 2, 0, 50, W / 2, 300, 1700);
    bg.addColorStop(0, "#2447a6");
    bg.addColorStop(0.45, "#0b1847");
    bg.addColorStop(1, "#050a24");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    const star = (x, y, r, a) => {
      g.save();
      g.globalAlpha = a;
      g.fillStyle = "#ffe27a";
      g.beginPath();
      g.moveTo(x, y - r);
      g.lineTo(x + r * 0.22, y - r * 0.22);
      g.lineTo(x + r, y);
      g.lineTo(x + r * 0.22, y + r * 0.22);
      g.lineTo(x, y + r);
      g.lineTo(x - r * 0.22, y + r * 0.22);
      g.lineTo(x - r, y);
      g.lineTo(x - r * 0.22, y - r * 0.22);
      g.closePath();
      g.fill();
      g.restore();
    };
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 70; i++) star(rnd() * W, rnd() * H, 4 + rnd() * 14, 0.25 + rnd() * 0.6);
    g.save();
    g.strokeStyle = "rgba(255,226,122,.8)";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(980, 60);
    g.lineTo(780, 130);
    g.stroke();
    g.restore();
    star(980, 60, 18, 1);
    g.textAlign = "center";
    g.fillStyle = "#ffd54a";
    g.font = "800 92px 'Playfair Display'";
    g.fillText("Mon top " + f, W / 2, 230);
    g.fillStyle = "#f7f3e6";
    g.font = "600 40px Lora";
    g.fillText(fit(g, `${S.me.name} · Miss France 2027`, 900), W / 2, 300);
    const top = 360, bottom = H - 190;
    const rowH = Math.min(170, (bottom - top) / picks.length);
    const imgs = await Promise.all(picks.map((id) => new Promise((ok) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => ok(null);
      im.src = photo(id);
    })));
    const gap = rowH * 0.12;
    const y0 = top + Math.max(0, (bottom - top - rowH * picks.length) * 0.4);
    picks.forEach((id, i) => {
      const c = cand(id);
      const y = y0 + i * rowH;
      const st = status(id);
      g.save();
      g.globalAlpha = st === "out" ? 0.4 : 1;
      g.fillStyle = i === 0 ? "rgba(255,213,74,.2)" : "rgba(255,255,255,.08)";
      round(g, 80, y, W - 160, rowH - gap, 22);
      g.fill();
      if (st === "in" || st === "miss") {
        g.strokeStyle = "#ffd54a";
        g.lineWidth = 4;
        g.stroke();
      }
      const mid = y + (rowH - gap) / 2;
      g.textAlign = "center";
      g.fillStyle = "#ffd54a";
      g.font = `800 ${Math.round(rowH * 0.42)}px 'Playfair Display'`;
      g.fillText(String(i + 1), 150, mid + rowH * 0.15);
      const r0 = (rowH - gap) / 2 - 10;
      const tx = imgs[i] && rowH > 70 ? 230 + r0 * 2 + 10 : 220;
      if (imgs[i] && rowH > 70) {
        g.save();
        g.beginPath();
        g.arc(220 + r0, mid, r0, 0, Math.PI * 2);
        g.clip();
        g.drawImage(imgs[i], 30, 0, 240, 240, 220, mid - r0, r0 * 2, r0 * 2);
        g.restore();
      }
      g.textAlign = "left";
      g.fillStyle = "#f7f3e6";
      const big = Math.round(Math.min(52, rowH * 0.33));
      g.font = `600 ${big}px Lora`;
      g.fillText(fit(g, c.name, W - tx - 160), tx, mid - (rowH > 90 ? big * 0.12 : -big * 0.35));
      if (rowH > 90) {
        g.fillStyle = "#e8cf86";
        g.font = `italic 600 ${Math.round(big * 0.72)}px 'Playfair Display'`;
        g.fillText(fit(g, "Miss " + c.region, W - tx - 160), tx, mid + big * 0.85);
      }
      if (st === "miss" || (i === 0 && !res().final)) star(W - 140, mid, Math.min(28, rowH * 0.22), 1);
      g.restore();
    });
    g.textAlign = "center";
    g.fillStyle = "#ffd54a";
    g.font = "800 50px 'Playfair Display'";
    const sc = S.me.scores[f];
    g.fillText(locked() && sc ? `${sc.pts} pts` : "Et toi, ton top ?", W / 2, H - 110);
    g.fillStyle = "#b8c2e8";
    g.font = "600 34px Lora";
    g.fillText("apphero.cloud/missprono", W / 2, H - 55);
    const url = cv.toDataURL("image/png");
    img.src = url;
    const dl = $("cardDl");
    if (dl) dl.href = url;
    S.cardCanvas = cv;
  }
  function fit(g, text, max) {
    let t = text;
    while (g.measureText(t).width > max && t.length > 3) t = t.slice(0, -2) + "…";
    return t;
  }
  function round(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  // ---------------------------------------------------------------- mode télé
  async function tele(code) {
    const T = $("tele");
    const X = '<button class="lnk x" data-telex>Fermer</button>';
    // Un numéro par ouverture : une réponse qui arrive après « Fermer » (ou après une réouverture) est ignorée.
    const run = (tele.run = (tele.run || 0) + 1);
    clearTimeout(tele.h);
    T.hidden = false;
    T.innerHTML = `${X}<div><p class="sub">Chargement du salon…</p></div>`;
    let v = null;
    const paint = () => {
      if (run !== tele.run || !v) return;
      const r = res();
      const lk = locked();
      const head = r.final ? `Miss France 2027 : Miss ${esc(cand(r.final[0]).region)} !` : lk ? "En direct" : "Faites vos pronos !";
      const best = v.players.length && v.players[0].pts > 0 ? v.players.filter((p) => p.pts === v.players[0].pts).map((p) => p.name) : [];
      const sub = r.final ? `${esc(cand(r.final[0]).name)} est élue.${best.length ? ` Dans le salon, victoire de ${esc(best.join(" et "))} !` : ""}` : r.top5 ? "Le top 5 est tombé." : r.top15 ? "Le top 15 est tombé." : "Les pronos sont verrouillés. Que la meilleure gagne !";
      const ready = v.players.filter((p) => p.ready).length;
      T.innerHTML = `${X}<div><p class="sub">Miss Prono · ${esc(v.name)} · top ${v.fmt}</p><h1>${head}</h1>
        ${!lk ? `<p class="sub">Flashe le QR code ou va sur apphero.cloud/missprono avec le code</p><div class="qr">${qrSvg(roomLink(v.code))}</div><div class="bigcode" style="text-align:left">${esc(v.code)}</div>` : `<p class="sub">${sub}</p>`}</div>
        <div>${!lk ? `<p class="sub">${ready} prono${ready > 1 ? "s" : ""} prêt${ready > 1 ? "s" : ""} sur ${v.players.length}</p>` : ""}${v.players.map((p, i) => `<div class="rank">${lk ? `<span class="n">${rankOf(v.players, i)}</span>` : ""}<span class="w">${esc(p.name)}</span><span class="p">${lk ? p.pts + " pts" : p.ready ? "✓ prêt" : "…"}</span></div>`).join("")}</div>`;
    };
    const draw = async () => {
      try {
        const fresh = await api(`/rooms/${code}`);
        if (run !== tele.run) return;
        v = fresh;
      } catch (e) {
        if (run !== tele.run) return;
        // Une coupure de réseau passagère : on garde le dernier classement affiché et on réessaie au tour suivant.
        if (e.status === 404 || !v) {
          T.innerHTML = `${X}<div><h1>${e.status === 404 ? "Salon introuvable" : "Connexion perdue"}</h1><p class="sub">${esc(e.status === 404 ? e.message : "Nouvel essai dans quelques secondes…")}</p></div>`;
          if (e.status === 404) v = null;
          return;
        }
      }
      paint();
    };
    tele.draw = paint;
    const loop = async () => {
      if (run !== tele.run) return;
      await loadCfg().catch(() => {});
      await draw();
      if (run === tele.run) tele.h = setTimeout(loop, locked() ? 10000 : 15000);
    };
    await draw();
    if (run === tele.run) tele.h = setTimeout(loop, locked() ? 10000 : 15000);
  }
  function closeTele() {
    tele.run = (tele.run || 0) + 1;
    clearTimeout(tele.h);
    $("tele").hidden = true;
    if (params.get("tele")) history.replaceState(null, "", location.pathname);
    render();
  }

  // ---------------------------------------------------------------- rendu et données
  function render() {
    stageBar();
    const nav = $("nav");
    const who = $("who");
    if (!S.me) {
      nav.hidden = true;
      who.hidden = true;
      $("main").innerHTML = viewName();
      return;
    }
    who.hidden = false;
    who.textContent = S.me.name;
    nav.hidden = false;
    nav.innerHTML = [["pronos", "Pronos"], ["salons", "Salons"], ["bonus", "Bonus"], ["classement", "Classement"], ["carte", "Ma carte"]]
      .map(([k, l]) => `<button class="${S.tab === k ? "on" : ""}" data-tab="${k}" aria-current="${S.tab === k ? "page" : "false"}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICON[k]}</svg>${l}</button>`).join("");
    const V = { pronos: viewPronos, salons: viewSalons, bonus: viewBonus, classement: viewBoard, carte: viewCard };
    $("main").innerHTML = V[S.tab]();
    if (S.tab === "carte") drawCard();
    if (S.tab === "pronos") applyFilter();
  }
  function keep(fn) {
    const y = window.scrollY;
    fn();
    window.scrollTo(0, y);
  }
  async function loadCfg() {
    try {
      const t0 = Date.now();
      S.cfg = await api("/config");
      const F = S.cfg.formats || [];
      if (F.length && !F.includes(S.fmt)) S.fmt = F[0];
      if (F.length && !F.includes(S.boardFmt)) S.boardFmt = F[0];
      if (typeof S.cfg.now === "number") S.skew = S.cfg.now - (t0 + Date.now()) / 2;
    } catch (e) {
      if (!S.cfg) throw e;
    }
  }
  async function loadMe() {
    if (!S.token) return (S.me = null);
    try {
      S.me = await api("/me");
      store.set(NAMEKEY, S.me.name);
    } catch (e) {
      if (e.status !== 401) throw e;
    }
  }
  async function loadRoom(quiet) {
    const code = S.roomCode;
    if (!code) return;
    try {
      const v = await api(`/rooms/${code}`);
      if (S.roomCode !== code) return; // on a quitté la page du salon entre-temps
      S.roomView = v;
      S.roomErr = null;
      if (v.players.some((p) => p.me)) S.ctxRoom = { code: v.code, name: v.name, fmt: v.fmt };
    } catch (e) {
      if (S.roomCode !== code) return;
      if (e.status === 404) {
        toast(e.message);
        S.roomCode = null;
        S.roomView = null;
      } else if (!S.roomView) S.roomErr = e.message; // pas de réseau : on propose de réessayer
      else if (!quiet) toast(e.message); // on garde le dernier classement connu
    }
  }
  async function loadBoard() {
    try {
      S.board = await api(`/board/${S.boardFmt}`);
    } catch (e) {
      toast(e.message);
    }
  }
  async function go(tab) {
    S.tab = tab;
    if (tab === "classement") {
      render();
      await loadBoard();
    }
    if (tab === "salons" && S.roomCode) await loadRoom();
    render();
    window.scrollTo(0, 0);
  }
  async function openRoom(code) {
    S.roomCode = code;
    S.roomView = null;
    S.roomErr = null;
    S.openPl = null;
    S.tab = "salons";
    render();
    await loadRoom();
    render();
    window.scrollTo(0, 0);
  }
  async function joinRoom(code) {
    const r = await api(`/rooms/${code}/join`, { method: "POST", body: {} });
    await loadMe();
    S.ctxRoom = { code, name: r.name, fmt: r.fmt };
    S.fmt = r.fmt;
    await openRoom(code);
    toast(`Bienvenue dans « ${r.name} » · Top ${r.fmt}`);
  }
  // Les enregistrements partent l'un après l'autre, et seul le dernier demandé pour un format compte :
  // un top modifié pendant un envoi (réseau lent) ne peut pas être écrasé par une réponse en retard.
  const saveSeq = {};
  let saveChain = Promise.resolve();
  function savePicks(f) {
    const n = (saveSeq[f] = (saveSeq[f] || 0) + 1);
    saveChain = saveChain.then(async () => {
      if (n !== saveSeq[f]) return;
      const picks = [...(S.drafts[f] || [])];
      if (picks.length !== f || !S.me) return;
      try {
        await api("/picks", { method: "PUT", body: { fmt: f, picks } });
        S.me.picks[f] = picks;
        delete S.saveErr[f];
        if ((S.drafts[f] || []).join() === picks.join()) store.set(DRAFT(f), null);
        const inRoom = S.ctxRoom && S.ctxRoom.fmt === f;
        toast(inRoom ? `Top ${f} enregistré pour « ${S.ctxRoom.name} » !` : `Top ${f} enregistré ! Partage ta carte ou invite tes amis.`);
      } catch (e) {
        if (e.status === 409) await loadCfg().catch(() => {});
        else S.saveErr[f] = true;
        toast(navigator.onLine === false ? "Pas de réseau : ton top sera enregistré dès qu'il revient." : e.message);
      }
      if (S.tab === "pronos" && S.me) keep(render);
    });
    return saveChain;
  }

  // Fenêtre « Mon compte » : pseudo + code de récupération.
  function account() {
    const sh = $("sheet");
    sh.innerHTML = `<div class="in"><h2 id="sheetTitle">Mon compte</h2>
      <p>Tu joues sous le pseudo <b>${esc(S.me.name)}</b>.</p>
      <p class="small">Ton code de récupération te permet de retrouver ta partie sur un autre téléphone ou navigateur (bouton « Retrouver mon compte » à l'accueil).</p>
      <div id="sheetCode"><div class="row"><button class="cta" data-showcode>Afficher mon code</button></div></div>
      ${INAPP_TIP}
      <div class="row"><button class="cta ghost" data-sheetx>Fermer</button></div></div>`;
    sh.hidden = false;
    sh.querySelector("[data-showcode]").focus();
  }
  function closeSheet(quiet) {
    $("sheet").hidden = true;
    if (!quiet) (S.sheetFrom || $("who"))?.focus?.();
    S.sheetFrom = null;
  }
  // Toucher une Miss : on choisit sa place dans le top (ou on la retire).
  function placeSheet(i) {
    const f = S.fmt;
    const dr = S.drafts[f] || (S.drafts[f] = []);
    const c = cand(i);
    const j = dr.indexOf(i);
    const slots = [];
    for (let k = 0; k < f; k++) {
      const who = dr[k];
      const on = true;
      const label = who === i ? "elle" : who != null ? esc(cand(who).region) : "libre";
      slots.push(`<button class="slot ${who === i ? "cur" : ""}" ${on ? `data-place="${k}" data-pc="${i}"` : "disabled"}><b>${k + 1}</b><small>${label}</small></button>`);
    }
    S.sheetFrom = document.activeElement;
    const sh = $("sheet");
    sh.innerHTML = `<div class="in"><div class="placehead"><img src="${photo(i)}" alt="" width="60" height="80"><div><p class="small" style="margin:0">Miss ${esc(c.region)}</p><h2 id="sheetTitle" style="margin:2px 0 0">${esc(c.name)}</h2></div></div>
      <p class="small" style="margin:12px 0 8px">${j >= 0 ? `En n° ${j + 1} de ton top ${f}. Choisis une autre place pour la déplacer.` : `À quelle place dans ton top ${f} ?`}</p>
      <div class="slots">${slots.join("")}</div>
      ${j < 0 && filled(dr) >= f ? `<p class="small">Ton top est complet : les Miss en dessous descendent d'une place et la n° ${f} sort.</p>` : ""}
      <div class="row">${j >= 0 ? `<button class="cta ghost" data-place="x" data-pc="${i}">La retirer</button>` : ""}<button class="cta ghost" data-sheetx>Annuler</button></div></div>`;
    sh.hidden = false;
    sh.querySelector("[data-place]")?.focus();
  }

  // ---------------------------------------------------------------- événements
  document.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = e.target.id;
    // Un seul envoi à la fois : un double appui ne crée ni deux joueurs ni deux salons.
    if (S.busy) return;
    S.busy = true;
    const btn = e.target.querySelector("button[type=submit]:not(:disabled)");
    if (btn) btn.disabled = true;
    try {
      if (id === "nameForm") {
        const name = $("name").value.trim();
        const r = await api("/players", { method: "POST", body: { name } });
        S.token = r.token;
        store.set(KEY, r.token);
        S.newCode = r.code;
        await loadMe();
        if (S.pending) {
          const code = S.pending.code;
          S.pending = null;
          await joinRoom(code);
        } else render();
      }
      if (id === "recoverForm") {
        const r = await api("/recover", { method: "POST", body: { code: $("rcode").value } });
        S.token = r.token;
        store.set(KEY, r.token);
        S.recover = false;
        await loadMe();
        toast(`Content de te revoir, ${r.name} !`);
        if (S.pending) {
          const code = S.pending.code;
          S.pending = null;
          await joinRoom(code);
        } else render();
      }
      if (id === "joinForm") {
        const code = $("code").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (code.length !== 5) toast("Le code d'un salon fait 5 caractères, par exemple ABCDE.");
        else await joinRoom(code);
      }
      if (id === "roomForm") {
        const r = await api("/rooms", { method: "POST", body: { name: $("rname").value.trim(), fmt: S.newFmt || S.cfg.formats[0] } });
        await loadMe();
        await openRoom(r.code);
      }
    } catch (err) {
      toast(err.message);
      if (err.status === 409 && id === "roomForm") {
        await loadCfg().catch(() => {});
        render();
      }
    } finally {
      S.busy = false;
      if (btn && btn.isConnected) btn.disabled = false;
    }
  });

  document.addEventListener("click", async (e) => {
    const mp = e.target.closest("[data-mp]");
    if (mp) {
      S.pick = +mp.dataset.mp;
      keep(render);
      $("pick")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    if (e.target.id === "sheet") return closeSheet();
    const t = e.target.closest("button,[data-tab]");
    if (!t) return;
    const d = t.dataset;
    try {
      if (d.tab) return go(d.tab);
      if (d.fmt) {
        S.fmt = +d.fmt;
        return keep(render);
      }
      if (d.c !== undefined) return placeSheet(+d.c);
      if (d.place !== undefined) {
        const f = S.fmt;
        const dr = S.drafts[f];
        const i = +d.pc;
        const j = dr.indexOf(i);
        let out = null;
        if (j >= 0) dr[j] = null;
        if (d.place !== "x") {
          const k = +d.place;
          while (dr.length < k) dr.push(null);
          if (dr[k] == null) dr[k] = i;
          else {
            // Place prise : on l'insère, les suivantes descendent jusqu'à la première place vide.
            dr.splice(k, 0, i);
            const hole = dr.indexOf(null, k + 1);
            if (hole >= 0) dr.splice(hole, 1);
          }
          while (dr.length > f) { const x = dr.pop(); if (x != null) out = x; }
        }
        while (dr.length && dr[dr.length - 1] == null) dr.pop();
        closeSheet(true);
        store.set(DRAFT(f), JSON.stringify(dr));
        keep(render);
        if (out !== null) toast(`Miss ${cand(out).region} sort de ton top ${f}.`);
        if (filled(dr) === f) savePicks(f);
        return;
      }
      if (d.view) {
        S.view = d.view;
        return keep(render);
      }
      if (d.zone !== undefined) {
        S.zone = S.zone === d.zone ? "" : d.zone;
        document.querySelectorAll("[data-zone]").forEach((b) => {
          b.classList.toggle("on", b.dataset.zone === S.zone);
          b.setAttribute("aria-pressed", String(b.dataset.zone === S.zone));
        });
        return applyFilter();
      }
      if (d.clear !== undefined) {
        if (!S.drafts[S.fmt]?.length || !confirm(`Effacer ton top ${S.fmt} ?`)) return;
        S.drafts[S.fmt] = [];
        store.set(DRAFT(S.fmt), "[]");
        return keep(render);
      }
      if (d.room) return openRoom(d.room);
      if (d.pl !== undefined) {
        S.openPl = S.openPl === d.pl ? null : d.pl;
        return keep(render);
      }
      if (d.recover !== undefined) {
        S.recover = true;
        render();
        return $("rcode")?.focus();
      }
      if (d.copycode) {
        return toast((await copy(d.copycode)) ? "Code copié !" : "Copie impossible ici : note ton code à la main.");
      }
      if (d.dismiss !== undefined) {
        S.newCode = null;
        return keep(render);
      }
      if (d.retry !== undefined) return savePicks(S.fmt);
      if (t.id === "who") return account();
      if (d.showcode !== undefined) {
        const r = await api("/me/code", { method: "POST", body: {} });
        $("sheetCode").innerHTML = `<div class="rcode">${esc(r.code)}</div><div class="row"><button class="cta" data-copycode="${esc(r.code)}">Copier</button></div><p class="small">Ce nouveau code remplace l'ancien.</p>`;
        return;
      }
      if (d.sheetx !== undefined) return closeSheet();
      if (d.back !== undefined) {
        S.roomCode = null;
        S.roomView = null;
        render(); // tout de suite, même sans réseau
        window.scrollTo(0, 0);
        await loadMe();
        if (S.tab === "salons" && !S.roomCode) render();
        return;
      }
      if (d.rf) {
        S.newFmt = +d.rf;
        document.querySelectorAll("[data-rf]").forEach((b) => b.classList.toggle("on", b === t));
        return;
      }
      if (d.dofmt) {
        S.fmt = +d.dofmt;
        return go("pronos");
      }
      if (d.share !== undefined) {
        const link = roomLink(S.roomView.code);
        const text = `Rejoins mon salon Miss Prono « ${S.roomView.name} » pour Miss France 2027 ! Code ${S.roomView.code}`;
        if (navigator.share) {
          try {
            return await navigator.share({ title: "Miss Prono", text, url: link });
          } catch (err) {
            if (err && err.name === "AbortError") return; // partage annulé
          }
        }
        return toast((await copy(`${text} ${link}`)) ? "Lien copié ! Colle-le dans ta conversation de famille." : `Donne le code ${S.roomView.code} à tes invités.`);
      }
      if (d.tele !== undefined) return tele(S.roomView.code);
      if (d.telex !== undefined) return closeTele();
      if (d.leave !== undefined) {
        const v = S.roomView;
        if (!confirm(v.isHost ? `Tu es l'hôte de « ${v.name} » : sans toi, personne ne validera les paris bonus. Tu pourras revenir avec le code ${v.code}. Quitter quand même ?` : `Quitter le salon « ${v.name} » ? Tu pourras revenir avec le code ${v.code}.`)) return;
        await api(`/rooms/${v.code}/leave`, { method: "POST", body: {} });
        if (S.ctxRoom && S.ctxRoom.code === v.code) S.ctxRoom = null;
        S.roomCode = null;
        S.roomView = null;
        await loadMe();
        toast("Tu as quitté le salon.");
        return render();
      }
      if (d.out) {
        const value = d.v === "" ? null : d.v === "1";
        const code = S.roomView.code;
        const r = await api(`/rooms/${code}/outcome`, { method: "PUT", body: { bet: d.out, value } });
        if (S.roomView && S.roomView.code === code) {
          S.roomView.outcome = r.outcome;
          keep(render);
          await loadRoom(true);
          if (S.tab === "salons" && S.roomCode === code) keep(render);
        }
        return;
      }
      if (d.bet) {
        const bets = { ...(S.me.bets || {}) };
        const v = d.v === "1";
        if (bets[d.bet] === v) delete bets[d.bet];
        else bets[d.bet] = v;
        S.me.bets = bets;
        keep(render);
        // Envois l'un après l'autre : seul le dernier état compte, même si le réseau traîne.
        const n = (S.betSeq = (S.betSeq || 0) + 1);
        S.betChain = (S.betChain || Promise.resolve()).then(async () => {
          if (n !== S.betSeq || !S.me) return;
          try {
            const r = await api("/bets", { method: "PUT", body: { bets: S.me.bets } });
            if (n === S.betSeq && S.me) S.me.bets = r.bets;
          } catch (err) {
            toast(err.message);
            if (n !== S.betSeq) return;
            if (err.status === 409) await loadCfg().catch(() => {});
            await loadMe().catch(() => {}); // on réaffiche ce qui est vraiment enregistré
            if (S.tab === "bonus") keep(render);
          }
        });
        return;
      }
      if (d.bf) {
        S.boardFmt = +d.bf;
        keep(render);
        await loadBoard();
        return keep(render);
      }
      if (d.myimg) {
        S.cardFmt = +d.myimg;
        return go("carte");
      }
      if (d.cf) {
        S.cardFmt = +d.cf;
        return keep(render);
      }
      if (d.sharecard !== undefined) {
        const blob = await new Promise((ok) => S.cardCanvas.toBlob(ok, "image/png"));
        const file = new File([blob], `miss-prono-top${S.cardFmt}.png`, { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file], text: "Mon pronostic Miss France 2027 sur apphero.cloud/missprono #MissFrance2027" }).catch(() => {});
        $("cardDl").click();
      }
    } catch (err) {
      toast(err.message);
      if (err.status === 401) render(); // compte introuvable : retour à l'accueil
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("sheet").hidden) return closeSheet();
    if (e.key === "Escape" && !$("tele").hidden) return closeTele();
    if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("g[data-mp]")) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "q") return;
    S.q = e.target.value;
    applyFilter();
  });

  // ---------------------------------------------------------------- démarrage
  async function start() {
    sky();
    try {
      await loadCfg();
    } catch (e) {
      $("main").innerHTML = `<h2>Pas encore là…</h2><p class="sub">${esc(e.message)}</p>`;
      return;
    }
    await loadMe().catch(() => {});
    const tv = (params.get("tele") || "").toUpperCase();
    const code = (params.get("salon") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (/^[A-Z0-9]{5}$/.test(tv)) {
      render();
      tele(tv);
    } else if (code.length === 5) {
      history.replaceState(null, "", location.pathname);
      if (S.me) {
        await joinRoom(code).catch((e) => toast(e.message));
      } else {
        try {
          const v = await api(`/rooms/${code}`);
          S.pending = { code, name: v.name, fmt: v.fmt };
        } catch (e) {
          toast(e.message);
        }
      }
    }
    render();
    // Les résultats officiels arrivent pendant l'émission : on rafraîchit (10 s une fois les pronos fermés).
    const tick = async () => {
      try {
        if (!document.hidden && !S.me) {
          // Pas encore de pseudo : on garde quand même l'heure et l'étape à jour.
          await loadCfg();
          stageBar();
        } else if (!document.hidden) {
          const before = S.cfg?.stage + String(locked());
          await loadCfg();
          const changed = before !== S.cfg?.stage + String(locked());
          if (changed || locked()) await loadMe();
          if (!S.me) {
            render(); // compte introuvable : retour à l'accueil
            throw 0;
          }
          if (S.tab === "salons" && S.roomCode) await loadRoom(true);
          if (S.tab === "classement") await loadBoard();
          const busy = document.activeElement?.matches?.("input,textarea");
          if (!busy && (changed || (S.tab === "salons" && S.roomCode) || S.tab === "classement" || (locked() && S.tab === "pronos"))) keep(render);
          else stageBar();
          if (changed && S.cfg.stage !== "avant") toast(S.cfg.stage === "couronne" ? "Miss France 2027 est élue !" : `Le ${S.cfg.stage === "top5" ? "top 5" : "top 15"} est tombé !`);
        }
      } catch {}
      setTimeout(tick, locked() ? 10000 : 30000);
    };
    setTimeout(tick, locked() ? 10000 : 30000);
    // Dès que le réseau revient, on renvoie les tops pas encore enregistrés.
    window.addEventListener("online", () => {
      for (const f of Object.keys(S.saveErr)) if (filled(S.drafts[f] || []) === +f) savePicks(+f);
    });
  }
  start();
}
