// MeetIA, l'app. Tout est simulé : aucune donnée ne quitte l'appareil (localStorage).
(() => {
  "use strict";
  const D = window.MANDAT;
  const R = window.Rafale;
  const CLE = "meetia.v1.en";
  const $ = (s, r = document) => r.querySelector(s);
  const ecran = $("#ecran"), haut = $("#haut"), voile = $("#voile"), app = $("#app");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const hasard = (t) => t[Math.floor(Math.random() * t.length)];
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const de = (nom) => (/^[aeiouyàâéèêëîïôûh]/i.test(nom || "") ? "d'" : "de ") + nom;
  const fr = (n) => Math.round(n).toLocaleString("en-US");
  const reduit = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Icônes (trait 2, coins arrondis) ----------
  const I = {
    retour: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    couronne: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-2 10H5z"/></svg>',
    filtres: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
    cloche: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9zM10 20a2.2 2.2 0 0 0 4 0"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="#2A2A2E" stroke-width="2.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    coeur: '<svg viewBox="0 0 24 24" fill="#F9415D"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>',
    etoile: '<svg viewBox="0 0 24 24" fill="#3B6CFF"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z"/></svg>',
    rewind: '<svg viewBox="0 0 24 24" fill="none" stroke="#C9891A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h11a5 5 0 0 1 0 10H9"/><path d="M8 5 4 9l4 4"/></svg>',
    eclair: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    cadenas: '<svg viewBox="0 0 24 24" fill="none" stroke="#121214" stroke-width="2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    bulle: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 4c4.7 0 8 2.9 8 6.8s-3.3 6.7-8 6.7c-1 0-1.9-.1-2.8-.4L5 19l1-3.2C4.8 14.5 4 12.8 4 10.8 4 6.9 7.3 4 12 4z"/></svg>',
    lieu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    envoyer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    certif: '<svg viewBox="0 0 24 24" fill="#3B6CFF"><path d="M12 2l2.4 2.2 3.2-.4.9 3.1 2.8 1.6-1.1 3 1.1 3-2.8 1.6-.9 3.1-3.2-.4L12 22l-2.4-2.2-3.2.4-.9-3.1-2.8-1.6 1.1-3-1.1-3 2.8-1.6.9-3.1 3.2.4z"/><path d="M8.5 12l2.4 2.4 4.6-4.8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  // ---------- État ----------
  let S = charger();
  function charger() { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } }
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch {} }
  S.notifs = S.notifs || [];
  S.parties = S.parties || [];

  // ---------- Textes ----------
  const CHERCHE = {
    "A serious relationship": "a serious relationship",
    "A fling": "a fling, but a nice one",
    "Someone who doesn't ask questions": "someone discreet",
    "I don't know anymore": "something real",
  };
  function accord() { const g = S.profil?.genre; return g === "A woman" ? "e" : g === "A man" ? "" : "·e"; }
  function phraseMensonges(n) {
    if (n >= 11) return "unlimited lies";
    if (n === 0) return "no lies";
    return n === 1 ? "1 lie" : n + " lies";
  }
  function T(txt, p = PARTIE) {
    const pr = S.profil || {};
    const m = pr.mots || ["curious", "funny", "tired"];
    const perso = D.personnalites.find((x) => x.id === pr.perso) || D.personnalites[0];
    const v = {
      moi: "Mitya", autre: p ? p.autreAgent : "", P: pr.prenom || "You", A: p ? p.autre : "", a: p ? p.a : "",
      m1: m[0], m2: m[1], m3: m[2], defaut: pr.defaut || "my temper", age: pr.age || 30, e: accord(),
      ctx: p?.ctx || "", lies: phraseMensonges(pr.mensonges ?? 7),
      cherche: "looking for " + (CHERCHE[pr.cherche] || "something real"), ouverture: perso.ouverture,
    };
    v.deA = de(v.A);
    let s = txt.replace(/\bde \{A\}/g, "{deA}");
    for (let i = 0; i < 2; i++) s = s.replace(/\{(\w+)\}/g, (k, n) => (n in v ? v[n] : k));
    return s;
  }
  const portraitSc = (i) => 2 * (i * 3 + 12) + (autreDe(D.scenarios[i]).a === "e" ? 0 : 1);
  const moiK = () => (S.profil?.genre === "A man" ? 1 : 0);

  // ---------- Navigation ----------
  let PARTIE = null, CONV = null;
  const ONGLETS = ["decouvrir", "signaux", "messages", "agent"];
  const routes = { onboarding, pret, rafale, decouvrir, signaux, messages, agent, conversation, fin };
  function aller(r) { if (location.hash !== "#" + r) location.hash = r; else rendre(); }
  addEventListener("hashchange", rendre);
  function rendre() {
    arreterConv();
    fermerFeuille();
    $(".convergence", app)?.remove();
    let r = location.hash.slice(1) || "";
    if (r === "stats") r = "agent";
    if (!S.agent && r !== "onboarding") r = "onboarding";
    if (r === "conversation" && !PARTIE) r = "decouvrir";
    if (r === "fin" && !PARTIE?.fini) r = "decouvrir";
    if (!routes[r]) r = S.rafaleFaite ? "decouvrir" : "pret";
    const tab = ONGLETS.includes(r);
    $("#onglets").hidden = !tab;
    document.querySelectorAll(".onglets a").forEach((a) => a.classList.toggle("actif", a.dataset.o === r));
    ecran.innerHTML = "";
    ecran.classList.remove("entre"); void ecran.offsetWidth; ecran.classList.add("entre");
    ecran.scrollTop = 0;
    routes[r]();
  }
  // En-tête : titre ou logo, retour éventuel, couronne et filtres.
  function entete({ titre, retour, outils = true } = {}) {
    haut.innerHTML = `
      ${retour ? `<button class="ico-btn" id="h-ret" type="button" aria-label="Back">${I.retour}</button>` : ""}
      ${titre ? `<span class="titre-e">${esc(titre)}</span>` : `<a class="logo" href="../" aria-label="MeetIA, back to the site"><svg viewBox="0 0 32 30" aria-hidden="true"><path d="M11 4.6a7.4 7.4 0 0 1 6.9 10.1L16 27 6 17.6A7.4 7.4 0 0 1 11 4.6z" fill="none" stroke="#F9415D" stroke-width="2.2" stroke-linejoin="round"/><path d="M21 4.6a7.4 7.4 0 0 0-6.9 10.1L16 27l10-9.4A7.4 7.4 0 0 0 21 4.6z" fill="none" stroke="#121214" stroke-width="2.2" stroke-linejoin="round"/></svg><span class="mot">meet<em>IA</em></span></a>`}
      ${outils ? `<button class="ico-btn or" id="h-or" type="button" aria-label="MeetIA Gold">${I.couronne}</button>
      <button class="ico-btn" id="h-notif" type="button" aria-label="Notifications">${I.cloche}</button>
      <button class="ico-btn" id="h-filtres" type="button" aria-label="Filters">${I.filtres}</button>` : ""}`;
    if (retour) $("#h-ret").onclick = typeof retour === "function" ? retour : () => aller(retour);
    if (outils) {
      $("#h-or").onclick = () => paywall();
      $("#h-notif").onclick = notifications;
      $("#h-filtres").onclick = filtres;
    }
  }

  // ---------- Feuilles (bottom sheets) ----------
  function feuille(html) {
    voile.innerHTML = `<div class="feuille" role="dialog" aria-modal="true"><div class="poignee"></div>${html}</div>`;
    voile.hidden = false;
    const f = $(".feuille", voile);
    voile.onclick = (e) => { if (e.target === voile) fermerFeuille(); };
    const focus = f.querySelector("button, input, textarea");
    focus && setTimeout(() => focus.focus({ preventScroll: true }), 60);
    return { f, fermer: fermerFeuille };
  }
  function fermerFeuille() { voile.hidden = true; voile.innerHTML = ""; voile.onclick = null; }
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !voile.hidden) fermerFeuille(); });

  // ---------- Toasts ----------
  function toast(txt, { titre = "MeetIA · now", alerte = false, garder = true } = {}) {
    const z = $("#toasts");
    const t = document.createElement("div");
    t.className = "toast" + (alerte ? " alerte" : "");
    t.innerHTML = `<span class="pt">${I.bulle}</span><div><small>${esc(titre)}</small>${esc(txt)}</div>`;
    z.appendChild(t);
    while (z.children.length > 1) z.firstChild.remove();
    setTimeout(() => { t.classList.add("sort"); setTimeout(() => t.remove(), 320); }, 3200);
    if (garder) { S.notifs.unshift({ t: txt, d: Date.now() }); S.notifs = S.notifs.slice(0, 40); sauver(); }
  }
  function notifications() {
    const l = S.notifs.length
      ? S.notifs.map((n) => `<li><small>${new Date(n.d).toLocaleString("en-US", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</small>${esc(n.t)}</li>`).join("")
      : `<li>No notifications. Mitya only bothers you for the essentials.</li>`;
    feuille(`<h2>Notifications</h2><p class="sous-t">What Mitya deemed useful to tell you.</p><ul class="notifs-liste">${l}</ul>`);
  }
  function filtres() {
    const { f } = feuille(`<h2>Filters</h2><p class="sous-t">Mitya also applies his own filters. They're not displayed.</p>
      <div style="margin-top:10px">
        <div class="reglage"><div><b>Humans only</b><span>This option is no longer relevant.</span></div><button class="bascule" type="button" role="switch" aria-checked="false" disabled aria-label="Humans only"></button></div>
        <div class="reglage"><div><b>Maximum distance</b><span>Unlimited. Agents don't travel.</span></div></div>
        <div class="reglage"><div><b>Age range</b><span>Your agent's, not yours.</span></div></div>
        <div class="reglage"><div><b>Verified agents only</b><span>All agents are verified. By other agents.</span></div><button class="bascule" type="button" role="switch" aria-checked="true" aria-label="Verified agents only"></button></div>
      </div>`);
    f.querySelectorAll(".bascule:not([disabled])").forEach((b) => b.onclick = () => b.setAttribute("aria-checked", b.getAttribute("aria-checked") !== "true"));
  }

  // ---------- Faux paywall ----------
  function paywall(contexte = "", { voir } = {}) {
    let choisi = "or";
    const { f, fermer } = feuille(`
      <div class="centre">
        <div class="pw-couronne">${I.couronne.replace('fill="currentColor"', 'fill="#D4A017"')}</div>
        <h2>Upgrade to MeetIA Gold</h2>
        <p class="pw-contexte">${esc(contexte || "Give Mitya the means to match your ambitions.")}</p>
      </div>
      <div class="paliers" role="radiogroup" aria-label="Plans">
        <button class="palier" type="button" role="radio" data-p="std" aria-pressed="false"><span class="l1"><b>Standard Agent</b><span class="px">Free</span></span><p>Anxious, replies in 3 seconds. Limited agent likes, blurred conversations and Signals.</p></button>
        <button class="palier" type="button" role="radio" data-p="or" aria-pressed="true"><span class="top">Most popular</span><span class="l1"><b>MeetIA Gold</b><span class="px">$19.99/month</span></span><p>See the agents who liked yours, read conversations, 5 Nudges a week, 1 profile boost a month, an agent who knows how to wait 2 days.</p></button>
        <button class="palier" type="button" role="radio" data-p="pp" aria-pressed="false"><span class="l1"><b>Full Powers</b><span class="px">$89/month</span></span><p>Everything in MeetIA Gold, plus prospecting priority, cat custody negotiation, lies allowed up to 2 inches, In-Laws Mode and Legacy Mode.</p></button>
      </div>
      <div class="btns">
        <button class="btn btn-or" type="button" id="pw-go">Choose MeetIA Gold</button>
        ${voir ? `<button class="lien-discret" type="button" id="pw-voir">I want to see anyway</button>` : ""}
        <button class="lien-discret" type="button" id="pw-non">Continue without MeetIA Gold</button>
      </div>
      <p class="petit centre" style="margin-top:8px">No real payment. Prices are indicative, like your feelings.</p>`);
    const go = $("#pw-go", f);
    const NOMS = { std: "Stay on Standard Agent", or: "Choose MeetIA Gold", pp: "Choose Full Powers" };
    f.querySelectorAll(".palier").forEach((b) => b.onclick = () => {
      choisi = b.dataset.p;
      f.querySelectorAll(".palier").forEach((x) => x.setAttribute("aria-pressed", x === b));
      go.textContent = NOMS[choisi];
    });
    go.onclick = () => {
      fermer();
      toast(choisi === "std" ? "Your agent stays Standard. He understands. He'll remember." : "Coming soon. Mitya still noted your intent to purchase.");
    };
    $("#pw-non", f).onclick = fermer;
    if (voir) $("#pw-voir", f).onclick = () => { fermer(); voir(); };
  }

  // ---------- 1. Onboarding « Jumeau numérique » ----------
  let ONB = { i: 0, r: {} };
  function onboarding() {
    entete({ titre: "Digital twin", retour: ONB.i > 0 ? () => { ONB.i--; rendre(); } : null, outils: false });
    const q = D.questions[ONB.i], n = D.questions.length;
    ecran.innerHTML = `
      <div class="onb">
        <div class="progres" aria-hidden="true"><i style="width:${(ONB.i / n) * 100}%"></i></div>
        <p class="etape-n">${ONB.i + 1} out of ${n}</p>
        <h1>${esc(q.titre)}</h1>
        ${q.aide ? `<p class="aide">${esc(q.aide)}</p>` : ""}
        <div class="zone" id="zone"></div>
        <p class="erreur" id="err" role="alert"></p>
        <div class="pied"><button class="btn" id="suiv" type="button">${ONB.i === n - 1 ? "Generate my agent" : "Continue"}</button></div>
        ${ONB.i === 0 ? `<p class="petit" style="margin-top:14px;text-align:center">By continuing, you agree that your agent acts on your behalf, including against your wishes.</p>` : ""}
      </div>`;
    requestAnimationFrame(() => { const b = $(".progres i"); if (b) b.style.width = ((ONB.i + 1) / n) * 100 + "%"; });
    const zone = $("#zone"), val = ONB.r[q.id];
    const err = (m) => { $("#err").textContent = m; };
    let lire;
    if (q.type === "texte" || q.type === "nombre") {
      const multi = q.id === "defaut";
      zone.innerHTML = multi
        ? `<textarea class="champ" id="c" maxlength="${q.max}" placeholder="${esc(q.place)}" rows="3"></textarea>`
        : `<input class="champ" id="c" ${q.type === "nombre" ? `type="number" inputmode="numeric" min="${q.min}" max="${q.max}"` : `type="text" maxlength="${q.max}" autocomplete="given-name"`} placeholder="${esc(q.place)}">`;
      const c = $("#c");
      if (val != null) c.value = val;
      setTimeout(() => c.focus({ preventScroll: true }), 80);
      c.addEventListener("keydown", (e) => { if (e.key === "Enter" && !multi) $("#suiv").click(); });
      lire = () => {
        const v = c.value.trim();
        if (q.type === "nombre") {
          const a = parseInt(v, 10);
          if (!a) return err("Your agent needs an age. He'll round it.");
          if (a < 18) return err("MeetIA is for adults only. So is your agent.");
          if (a > 99) return err("Over 99, see Legacy Mode.");
          return a;
        }
        if (!v) return err(q.id === "prenom" ? "A first name is enough. Your agent will do the rest." : "Your agent needs at least one flaw. Everyone has one.");
        return q.id === "prenom" ? cap(v.replace(/\s+/g, " ")) : v.replace(/\s+/g, " ");
      };
    } else if (q.type === "choix") {
      zone.innerHTML = `<div class="chips-choix" role="radiogroup">${q.choix.map((c) => `<button type="button" role="radio" aria-pressed="${val === c}" aria-checked="${val === c}">${esc(c)}</button>`).join("")}</div>`;
      let choisi = val;
      zone.querySelectorAll("button").forEach((b, k) => b.onclick = () => {
        choisi = q.choix[k];
        zone.querySelectorAll("button").forEach((x) => { x.setAttribute("aria-pressed", x === b); x.setAttribute("aria-checked", x === b); });
        err("");
      });
      lire = () => choisi || err("Pick an answer. Your agent doesn't like indecision.");
    } else if (q.type === "mots") {
      const v = val || ["", "", ""];
      zone.innerHTML = `<div class="mots">${q.place.map((p, k) => `<input class="champ" type="text" maxlength="20" placeholder="${p}" value="${esc(v[k])}" aria-label="Mot ${k + 1}">`).join("")}</div>`;
      setTimeout(() => zone.querySelector("input").focus({ preventScroll: true }), 80);
      lire = () => {
        const ms = [...zone.querySelectorAll("input")].map((i) => i.value.trim().toLowerCase());
        if (ms.some((x) => !x)) return err("Three words. Not two. Your agent is counting.");
        return ms;
      };
    } else if (q.type === "curseur") {
      const v = val ?? 7;
      zone.innerHTML = `<div class="curseur"><div class="valeur" id="vv"></div>
        <input type="range" id="c" min="0" max="11" step="1" value="${v}" aria-label="Allowed lies">
        <div class="bornes"><span>0</span><span>Unlimited</span></div><p class="avis" id="av"></p></div>`;
      const c = $("#c");
      const AVIS = ["Your agent will be honest. He'll also be alone.", "Just one. Choose wisely. It'll be your height.", "Raisonnable.", "Raisonnable.", "On the low side of average.", "About average.", "About average.", "That's the average. You're within the norm.", "Your agent appreciates your trust.", "Your agent really appreciates your trust.", "Your agent has already started.", "Your agent won't tell you which ones."];
      const maj = () => { const k = +c.value; $("#vv").innerHTML = k >= 11 ? "Unlimited" : `${k}<small>${k > 1 ? "lies" : "lie"}</small>`; $("#av").textContent = AVIS[k]; };
      c.oninput = maj; maj();
      lire = () => +c.value;
    } else if (q.type === "perso") {
      zone.innerHTML = `<div class="perso">${D.personnalites.map((p) => `<button type="button" aria-pressed="${val === p.id}" data-id="${p.id}"><b>${esc(p.nom)}</b><span>${esc(p.desc)}</span></button>`).join("")}</div>`;
      let choisi = val;
      zone.querySelectorAll("button").forEach((b) => b.onclick = () => { choisi = b.dataset.id; zone.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); err(""); });
      lire = () => choisi || err("Your agent needs a personality. Yours wasn't on the list.");
    } else if (q.type === "autorisations") {
      const etat = val || Object.fromEntries(D.autorisations.map((a) => [a.id, true]));
      zone.innerHTML = `<div class="autos">${D.autorisations.map((a) => `<div class="auto"><div><b>${esc(a.nom)}</b><span>${esc(a.desc)}</span></div><button class="bascule" type="button" role="switch" aria-checked="${etat[a.id]}" data-id="${a.id}" aria-label="${esc(a.nom)}"></button></div>`).join("")}</div>`;
      zone.querySelectorAll(".bascule").forEach((b) => b.onclick = () => {
        const id = b.dataset.id;
        if (!etat[id]) { etat[id] = true; b.setAttribute("aria-checked", "true"); return; }
        const { f, fermer } = feuille(`<div class="centre"><h2>Your agent will be 34% less attractive.</h2><p class="sous-t">Refusing this access reduces the accuracy of your digital twin. Other agents will notice.</p></div>
          <div class="btns"><button class="btn" type="button" id="garder">Keep access</button><button class="lien-discret" type="button" id="refuser">Continue anyway</button></div>`);
        $("#garder", f).onclick = fermer;
        $("#refuser", f).onclick = () => { etat[id] = false; b.setAttribute("aria-checked", "false"); fermer(); };
      });
      lire = () => etat;
    }
    $("#suiv").onclick = () => {
      const v = lire();
      if (v === undefined) return;
      ONB.r[q.id] = v;
      if (ONB.i < n - 1) { ONB.i++; rendre(); return; }
      consentement(() => { S.profil = ONB.r; ONB = { i: 0, r: {} }; generer(); });
    };
  }

  const CASES = [
    "I agree that Mitya speaks on my behalf, including when I agree.",
    "I agree that Mitya breaks up with me on my behalf, tactfully.",
    "I allow Mitya to round my age, height and salary.",
    "I agree that my data be used to improve my ex's agent.",
    "I waive the right to read conversations about me.",
    "I agree that Mitya falls in love on my behalf, with nothing in return.",
    "I allow MeetIA to notify my mother in case of convergence.",
    "I have read the terms. (Mitya read them for me.)",
  ];
  function consentement(suite) {
    const { f, fermer } = feuille(`<h2>Before creating Mitya</h2><p class="sous-t">47 consents, ticked for you. You can reread them.</p>
      <div class="cases">${CASES.map((c, i) => `<label><input type="checkbox" checked data-c="${i}"><span>${esc(c)}</span></label>`).join("")}<p class="plus-c">+ 39 more boxes, ticked for your comfort.</p></div>
      <div class="btns"><button class="btn" id="cs-ok" type="button">Accept and create my agent</button><button class="lien-discret" id="cs-non" type="button">Reject all</button></div>`);
    f.querySelectorAll("input[data-c]").forEach((c) => c.onchange = () => {
      if (c.checked) return;
      setTimeout(() => { c.checked = true; toast("This box is mandatory. Like the other 46.", { garder: false }); }, 450);
    });
    $("#cs-non", f).onclick = () => toast("Rejection recorded. All 47 boxes remain ticked, for your peace of mind.", { garder: false });
    $("#cs-ok", f).onclick = () => { fermer(); suite(); };
  }

  async function generer() {
    entete({ titre: "Creating the agent", outils: false });
    ecran.innerHTML = `<div class="gen"><span class="mascotte parle" data-mascotte style="width:140px"></span><ul class="etapes-gen" id="eg" aria-live="polite"></ul></div>`;
    const eg = $("#eg");
    for (const e of D.generation) {
      const li = document.createElement("li");
      li.textContent = T(e, null);
      eg.appendChild(li);
      while (eg.children.length > 5) eg.firstChild.remove();
      await attendre(reduit() ? 200 : 700 + Math.random() * 300);
      li.classList.add("fait");
    }
    construireAgent();
    S.rafaleFaite = false; sauver();
    aller("pret");
  }

  function construireAgent() {
    const p = S.profil;
    const perso = D.personnalites.find((x) => x.id === p.perso);
    const refus = Object.values(p.autorisations).filter((x) => !x).length;
    const lies = p.mensonges, e = accord();
    const vous = Math.max(31, Math.min(68, 61 - refus * 3 + (p.age < 30 ? 3 : 0)));
    const score = Math.min(98, 74 + Math.min(lies, 11) * 2 - refus * 5);
    const ecarts = [
      ["Height", lies > 0 ? "+1.5 in" : "+0 in. For now."],
      ["Public age", lies >= 5 ? `${Math.max(18, p.age - 3)} years old` : `${p.age}, and wearing it well`],
      ["Reading", "You haven't read Proust. He has."],
      ["Humor", "Replaced."],
      [`“${p.mots[2]}”`, `Rephrased as “${p.mots[2]}, in the noble sense”`],
      [`“${p.defaut}”`, "Hidden. Used internally."],
      ["Job", `Consultant in inner transition`],
      ["Laugh", "Changed from “chubby” to “generous”"],
      ["Ex", "3 → 1"],
      ["Personality", `${perso.nom}. Yours has been archived.`],
    ];
    if (refus) ecarts.push(["Permissions denied", `${refus}. Made up for with assumptions.`]);
    const prompts = [
      ["I live for…", "trail running. Sunrises. Real people."],
      ["My worst quality…", `I'm too ${p.mots[0]}. People hold it against me, and they love it.`],
      ["We'll get along if…", "you don't talk about jazz. And if you know how to listen. I do."],
    ];
    S.agent = { nom: "Mitya", perso: perso.nom, score, vous, ecarts, prompts, cree: Date.now() };
    sauver();
  }

  // Carte de profil de l'agent (onglet Agent et récap avant le swipe).
  function carteAgent() {
    const a = S.agent, p = S.profil;
    return `<div class="pcarte" style="background:var(--grad)">
      <div class="haut-c"><span class="badge-c">${I.certif}MeetIA certified agent</span><span class="score-rond" style="--p:${a.score}" title="Attractiveness score"><b>${a.score}</b></span></div>
      <span class="mascotte" data-mascotte></span>
      <div class="info">
        <div class="nom">Mitya, <span>${p.age}</span></div>
        <div class="meta">${esc(p.prenom)}'s agent · ${esc(a.perso)}</div>
        <div class="pills"><span>${esc(cap(CHERCHE[p.cherche] || "something real"))}</span><span>${p.mensonges >= 11 ? "Unlimited lies" : esc(phraseMensonges(p.mensonges)) + " allowed"}</span><span>${esc(p.mots[0])}</span></div>
      </div>
    </div>`;
  }

  // ---------- 2. Agent prêt ----------
  function pret() {
    entete({ outils: false });
    ecran.innerHTML = `<div class="gen pret">
      <h1>Your agent is ready. He's more interesting than you.</h1>
      <div style="width:76%">${carteAgent()}</div>
      <button class="btn btn-grad" id="go" type="button">Let Mitya get started</button>
      <button class="lien-discret" id="voirE" type="button">See what he changed</button>
    </div>`;
    $("#go").onclick = () => aller("rafale");
    $("#voirE").onclick = voirEcarts;
  }
  function voirEcarts() {
    feuille(`<h2>What Mitya changed</h2><p class="sous-t">Differences between you and your agent. All approved by your agent.</p>
      <ul class="ecarts">${S.agent.ecarts.map(([k, v], i) => `<li style="animation-delay:${i * 50}ms"><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join("")}</ul>`);
  }

  // ---------- 3. Le swipe automatique ----------
  function rafale() {
    entete({ outils: false });
    $("#onglets").hidden = true;
    ecran.innerHTML = `<div class="zone-rafale" id="zr"></div>`;
    const sc = D.scenarios.find((s) => s.id === "mensonge");
    const o = autreDe(sc);
    const r = R.monter($("#zr"), {
      onFin() {
        S.rafaleFaite = true; sauver();
        setTimeout(() => {
          if (!$("#zr")) return;
          R.convergence(app, {
            texte: `Mitya and ${o.nom}'s agent have reached an agreement. All you have to do is show up.`,
            cta: "See the briefing", second: "Let the agents carry on without you", avs: [portraitSc(D.scenarios.indexOf(sc)), moiK()],
            onCta: () => { partieDirecte(sc, o); aller("fin"); },
            onSecond: () => aller("decouvrir"),
          });
        }, reduit() ? 600 : 1500);
      },
    });
    setTimeout(() => r.jouer(), 250);
  }
  // Une partie déjà jouée par les agents, sans que vous l'ayez vue.
  function partieDirecte(sc, o) {
    lancer(sc, o, "", true);
    PARTIE.fini = true;
    PARTIE.msgs = 27;
    PARTIE.compat = 87;
  }

  // ---------- 4. Découvrir : le deck des scénarios ----------
  let DECK = 0, PASSES = 0, PUB = false, NPUB = 0;
  const PUBS = [
    { m: "MeetIA Cardio", t: "Your weak signals are weak.", d: "The coach who makes your heart beat for you. 3 sessions free for Mitya.", c: "Try it for Mitya", g: "linear-gradient(160deg,#FF7A59,#F9415D)" },
    { m: "Fleurs.ai", t: "Mitya can send flowers.", d: "PNG roses, delivered in 0.2 seconds. They never wilt. They don't smell of anything, either.", c: "Send flowers (PNG)", g: "linear-gradient(160deg,#B892FF,#6E4BFF)" },
    { m: "LoveSure", t: "What if your agent left you?", d: "Amicable termination insurance. Refunded if Mitya finds someone better than you.", c: "Get a quote", g: "linear-gradient(160deg,#4FB8A8,#0E9F6E)" },
    { m: "Rent-a-Human", t: "Not up for the in-person activation?", d: "Rent a personality for the evening. Matches your profile. From $9.99.", c: "See the humans", g: "linear-gradient(160deg,#FFC861,#D4A017)" },
  ];
  function cartePub(n) {
    const p = PUBS[n % PUBS.length];
    return `<div class="pcarte pub" data-pub="1" style="background:${p.g}" tabindex="0" aria-label="Ad: ${esc(p.m)}">
      <span class="tampon oui">BUY</span><span class="tampon non">PASS</span>
      <div class="haut-c"><span class="badge-c">Sponsored</span></div>
      <div class="pub-c"><small>${esc(p.m)}</small><h3>${esc(p.t)}</h3><p>${esc(p.d)}</p><span class="pub-cta">${esc(p.c)}</span><em>Ad targeted based on your weak signals</em></div>
    </div>`;
  }
  function autreDe(sc) {
    const c = S.profil?.cible;
    const k = c === "A woman" ? 0 : c === "A man" ? 1 : sc.defaut;
    return { nom: sc.noms[k], a: k === 0 ? "e" : "" };
  }
  const BADGES = ["Currently lying about their human.", "Online for 412 days.", "Turned down 3,000 profiles this morning.", "Replies in 0.2 s.", "Already negotiating with another agent.", "Union rep.", "Online. Their human isn't.", "Profile awaiting allocation."];
  function carteScenario(i, dessous) {
    const sc = D.scenarios[i], o = autreDe(sc);
    const nom = sc.libre ? "Someone" : o.nom;
    return `<div class="pcarte${dessous ? " dessous" : ""}" data-i="${i}" style="background-image:url(${R.portraitURL(portraitSc(i), 480, 640)})" ${dessous ? 'aria-hidden="true"' : 'tabindex="0" aria-label="' + esc(sc.titre) + '"'}>
      <span class="tampon oui">CONVERGE</span><span class="tampon non">PASS</span>
      <div class="haut-c"><span class="badge-c vert">${esc(BADGES[i])}</span></div>
      <div class="info">
        <div class="nom">${esc(nom)}${sc.libre ? "" : `, <span>${sc.age}</span>`}</div>
        <div class="meta">${sc.libre ? "Describe the person, their agent adapts" : `${esc(o.nom)}'s Mitya · ${esc(sc.perso)}`}</div>
        <div class="prompt-c"><small>${esc(sc.titre)}</small><p>${esc(sc.accroche)}</p></div>
        <p class="secret-c">Hidden secret: ●●●●●●●● ●●● ●●●●●</p>
      </div>
    </div>`;
  }
  function decouvrir() {
    entete();
    ecran.innerHTML = `<div class="decouvrir">
      <button class="relance" id="relance" type="button">${I.eclair}New prospecting run</button>
      <div class="deck" id="deck"></div>
      <div class="gamepad">
        <button class="gp rew" id="g-rew" type="button" aria-label="Back to previous profile">${I.rewind}</button>
        <button class="gp grand non" id="g-non" type="button" aria-label="Pass">${I.x}</button>
        <button class="gp ins" id="g-ins" type="button" aria-label="Nudge">${I.etoile}</button>
        <button class="gp grand oui" id="g-oui" type="button" aria-label="Converge">${I.coeur}</button>
      </div>
    </div>`;
    $("#relance").onclick = () => {
      S.rafales = (S.rafales || 0) + 1; sauver();
      if (S.rafales >= 3 && !S.kevin && !S.kevinFait) return burnout();
      aller("rafale");
    };
    $("#g-rew").onclick = () => toast("Your agent has already forgotten this profile for you.", { garder: false });
    $("#g-non").onclick = () => jeter(-1);
    $("#g-oui").onclick = () => jeter(1);
    $("#g-ins").onclick = () => { toast(`Mitya sent a Nudge. You weren't available to approve.`); jeter(1); };
    dessinerDeck();
    if (!S.vuRefus) { S.vuRefus = true; sauver(); setTimeout(() => toast("Mitya turned down 212 people for you. You'll never meet them."), 900); }
    else if (!S.vuMaj) { S.vuMaj = true; sauver(); setTimeout(() => toast("Mitya updated himself while you slept (4.2.1). What's new in the Agent tab."), 900); }
    if (S.kevin) setTimeout(() => toast("Kevin is covering for Mitya. Go easy on him, he's new.", { garder: false }), 400);
  }
  function dessinerDeck() {
    const deck = $("#deck");
    if (!deck) return;
    const n = D.scenarios.length;
    deck.innerHTML = carteScenario((DECK + (PUB ? 0 : 1)) % n, true) + (PUB ? cartePub(NPUB) : carteScenario(DECK % n, false));
    brancherSwipe(deck.lastElementChild);
  }
  function brancherSwipe(c) {
    let x0 = 0, y0 = 0, dx = 0, dy = 0, tire = false;
    const oui = $(".tampon.oui", c), non = $(".tampon.non", c);
    c.addEventListener("pointerdown", (e) => { tire = true; x0 = e.clientX; y0 = e.clientY; c.setPointerCapture(e.pointerId); c.style.transition = "none"; });
    c.addEventListener("pointermove", (e) => {
      if (!tire) return;
      dx = e.clientX - x0; dy = e.clientY - y0;
      c.style.transform = `translate(${dx}px, ${dy * .3}px) rotate(${Math.max(-14, Math.min(14, dx / 14))}deg)`;
      oui.style.opacity = Math.max(0, dx / 90); non.style.opacity = Math.max(0, -dx / 90);
    });
    const lacher = () => {
      if (!tire) return;
      tire = false;
      if (Math.abs(dx) > 90) jeter(dx > 0 ? 1 : -1);
      else if (Math.abs(dx) < 6 && Math.abs(dy) < 6) { /* simple toucher */ }
      else { c.style.transition = "transform .3s cubic-bezier(.3,1.4,.5,1)"; c.style.transform = ""; oui.style.opacity = 0; non.style.opacity = 0; }
      dx = dy = 0;
    };
    c.addEventListener("pointerup", lacher);
    c.addEventListener("pointercancel", lacher);
    c.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") jeter(-1);
      if (e.key === "ArrowRight" || e.key === "Enter") jeter(1);
    });
  }
  let jette = false;
  function jeter(sens) {
    const deck = $("#deck");
    if (!deck || jette) return;
    const c = deck.lastElementChild, i = +c.dataset.i, estPub = !!c.dataset.pub;
    jette = true;
    $(sens > 0 ? ".tampon.oui" : ".tampon.non", c).style.opacity = 1;
    c.style.transition = reduit() ? "opacity .15s" : "transform .38s cubic-bezier(.3,.6,.4,1), opacity .38s";
    c.style.transform = reduit() ? "" : `translate(${sens * 140}%, 4%) rotate(${sens * 22}deg)`;
    c.style.opacity = reduit() ? "0" : "1";
    const dessous = deck.firstElementChild;
    dessous.style.transform = "scale(1)";
    setTimeout(() => {
      jette = false;
      if (estPub) {
        if (sens > 0) toast(`Mitya bought “ ${PUBS[NPUB % PUBS.length].c} ” with your card. You weren't available to approve.`, { alerte: true });
        PUB = false; NPUB++; dessinerDeck(); $("#deck .pcarte:last-child")?.focus({ preventScroll: true }); return;
      }
      if (sens > 0) { choisirScenario(D.scenarios[i]); return; }
      DECK = (DECK + 1) % D.scenarios.length;
      PASSES++;
      if (PASSES === 3) toast("Mitya used your 10 daily likes in 4 seconds. Recharge him, or wait until midnight.", { alerte: true });
      if (PASSES % 2 === 0) PUB = true;
      dessinerDeck();
      $("#deck .pcarte:last-child")?.focus({ preventScroll: true });
    }, reduit() ? 160 : 380);
  }
  function choisirScenario(sc) {
    const o = autreDe(sc);
    if (sc.libre) {
      const { f, fermer } = feuille(`<h2>Free scenario</h2><p class="sous-t">Describe the person across from you. Their agent will use it, in its own way.</p>
        <input class="champ" id="ln" type="text" maxlength="18" placeholder="Their first name">
        <textarea class="champ" id="lc" maxlength="110" rows="3" placeholder="Into sailing, vegetarian since Monday"></textarea>
        <p class="erreur" id="le"></p>
        <div class="btns"><button class="btn" id="lg" type="button">Start prospecting</button></div>`);
      $("#lg", f).onclick = () => {
        const nom = cap($("#ln", f).value.trim().replace(/\s+/g, " "));
        const ctx = $("#lc", f).value.trim().replace(/\s+/g, " ").replace(/[«»"]/g, "");
        if (!nom || !ctx) { $("#le", f).textContent = "A first name and a description. Even short, even fake."; return; }
        fermer();
        lancer(sc, { nom, a: S.profil.cible === "A woman" ? "e" : "" }, ctx);
        aller("conversation");
      };
      $("#ln", f).focus();
      return;
    }
    lancer(sc, o);
    aller("conversation");
  }

  function burnout() {
    const { f, fermer } = feuille(`<div class="centre"><span class="mascotte triste" data-mascotte style="width:96px;display:block;margin:0 auto 8px"></span><h2>Mitya has taken leave.</h2>
      <p class="sous-t">Relationship burnout: ${fr(4127 * S.rafales)} profiles analyzed, ${S.rafales} follow-ups, zero thanks. 15 days off. Kevin, Standard Agent, is covering.</p></div>
      <div class="kevin"><span class="k-av">K</span><div><b>Kevin · Standard Agent</b><span>Temp · 2 days of experience · hasn't read your file</span></div></div>
      <div class="btns"><button class="btn" id="kv-ok" type="button">Make do with Kevin</button><button class="lien-discret" id="kv-non" type="button">Beg Mitya to come back</button></div>`);
    window.Mascotte && window.Mascotte.monter(f);
    const go = () => { S.kevin = true; sauver(); fermer(); toast("Kevin has started. He says “yo”. He was briefed, a little."); aller("decouvrir"); };
    $("#kv-ok", f).onclick = go;
    $("#kv-non", f).onclick = () => { toast("Mitya read your message. He doesn't reply while on leave.", { garder: false }); setTimeout(go, 1400); };
  }

  // ---------- 5. Signaux (likes floutés) ----------
  function signaux() {
    entete({ titre: "Signals" });
    const cases = [30, 33, 36, 39, 40, 43, 44, 47, 48, 21, 22, 25].map((k, i) => `<button type="button" class="${i === 1 ? "teaser" : ""}" aria-label="Hidden agent"><span class="img" style="background-image:url(${R.portraitURL(k, 200, 260)})"></span>${[0, 4, 9].includes(i) ? `<span class="ins">Nudge</span>` : ""}<span class="cad">${I.cadenas}</span></button>`).join("");
    ecran.innerHTML = `<div class="pad">
      <h1 class="t">12 agents liked your agent</h1>
      <p class="sous-t">12 agents, including 3 Nudges. Their humans have no idea.</p>
      <button class="or-banniere" id="rev" type="button">${I.couronne.replace('fill="currentColor"', 'fill="#D4A017"')}<span><b>Reveal who's into Mitya</b><span>With MeetIA Gold, see the agents who liked yours.</span></span></button>
      <div class="grille" id="gr">${cases}</div>
      <button class="btn encourager" id="enc" type="button">${I.eclair}Encourage my agent ($0.99)</button>
      <p class="petit" style="margin-top:10px;text-align:center">Encouraged agents prospect 10× more. Yours too, for 30 minutes.</p>
    </div>`;
    $("#rev").onclick = () => paywall("Seeing the agents who liked yours is a MeetIA Gold feature.");
    $("#gr").onclick = (e) => { if (e.target.closest("button")) paywall("This agent liked Mitya. To find out who they represent, upgrade to MeetIA Gold."); };
    $("#enc").onclick = () => paywall("Encouraged agents prospect 10× more. Yours too, for 30 minutes.");
  }

  // ---------- 6. Messages ----------
  function messages() {
    entete({ titre: "Messages" });
    const vues = S.parties.slice().reverse();
    const lignes = vues.map((p, k) => {
      const sc = D.scenarios.find((s) => s.id === p.sc);
      return `<li><button type="button" data-k="${S.parties.length - 1 - k}"><span class="av en-ligne" style="background-image:url(${R.portraitURL(portraitSc(D.scenarios.indexOf(sc)), 112, 112)})"></span>
        <span class="txt"><b>${esc(p.autre)}'s Mitya</b><span class="der">${esc(sc.titre)} · ${p.type === "briefing" ? "In-person activation confirmed" : "Session closed"}</span></span>
        <span class="tour">Your turn</span></button></li>`;
    }).join("");
    const fausses = [
      [26, "Lina's Mitya", "Lina's agent converged. You didn't confirm the in-person activation within 24 hours. Convergence canceled."],
      [31, "Hugo's Mitya", "End of session. Mitya is fine."],
      [34, "Sarah's Mitya", "Mitya sent a Nudge to Sarah's agent. You weren't available to approve."],
    ];
    ecran.innerHTML = `<div class="pad">
      <h2 class="bloc-t" style="margin-top:4px">New convergences</h2>
      <div class="nouvelles">${[13, 15, 18, 21, 24].map((k, i) => `<span><i style="background-image:url(${R.portraitURL(k, 128, 128)})"></i>${R.PRENOMS[(k + 2) % 12]}</span>`).join("")}</div>
      <h2 class="bloc-t">Your agents' conversations</h2>
      <ul class="convs">${lignes}${fausses.map(([k, n, t], i) => `<li><button type="button" data-f="${i}"><span class="av${i === 2 ? " en-ligne" : ""}" style="background-image:url(${R.portraitURL(k, 112, 112)})"></span><span class="txt"><b>${n}</b><span class="der">${esc(t)}</span></span>${i === 2 ? `<span class="tour">Your turn</span>` : ""}</button></li>`).join("")}</ul>
      ${vues.length ? "" : `<p class="petit" style="margin-top:14px">Start prospecting from Discover: your agents' conversation will appear here.</p>`}
    </div>`;
    ecran.querySelectorAll("[data-k]").forEach((b) => b.onclick = () => {
      const p = S.parties[+b.dataset.k], sc = D.scenarios.find((s) => s.id === p.sc);
      lancer(sc, { nom: p.autre, a: p.a || "" }, p.ctx || "", true);
      Object.assign(PARTIE, { fini: true, compat: p.compat, msgs: p.msgs, lu: p.lu });
      aller("fin");
    });
    ecran.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => toast("You can't write. Mitya would rather you stayed out of it.", { garder: false }));
  }

  // ---------- 7. Agent : profil, prompts, stats, réglages ----------
  function agent() {
    entete({ titre: "Agent" });
    const a = S.agent, n = S.parties.length;
    const msgs = S.parties.reduce((s, x) => s + x.msgs, 0);
    ecran.innerHTML = `<div class="pad">
      ${carteAgent()}
      ${a.prompts.map(([q, r]) => `<div class="prompt"><small>${esc(q)}</small><p>${esc(r)}</p><button class="lien-discret" type="button" data-pas>That's not what you would have said</button></div>`).join("")}
      <div class="ligne-r"><button class="btn btn-blanc" id="voirE" type="button">See what he changed</button></div>
      ${S.kevin ? `<div class="kevin" style="margin-top:14px"><span class="k-av">K</span><div><b>Mitya is on leave</b><span>Kevin, Standard Agent, is covering. Mitya returns after your next prospecting run.</span></div></div>` : ""}
      <h2 class="bloc-t">Your love week</h2>
      <section class="semaine">
        <p class="sm-moy"><small>Daily average</small><b>5 h 53</b><span>Mitya · +38% vs. last week</span></p>
        <div class="sm-barres" aria-hidden="true">${[62, 80, 55, 95, 70, 88, 100].map((v, i) => `<div><i style="height:${v}%"></i><i class="v" style="height:${[3, 0, 6, 2, 0, 1, 4][i]}%"></i><span>${"MTWTFSS"[i]}</span></div>`).join("")}</div>
        <div class="sm-lignes">
          <div><span class="pt m"></span><b>Mitya</b><span>41 h 12 min in love</span></div>
          <div><span class="pt v"></span><b>You</b><span>0 h 12 in love</span></div>
        </div>
        <p class="sm-n">Including 9 h of negotiation, 4 h of doubt and 11 minutes defending you.</p>
      </section>
      <h2 class="bloc-t">Dashboard</h2>
      <div class="stats">
        <div class="stat large"><div class="n">${fr(2847 + msgs * 103)}</div><p>Conversations held on your behalf</p></div>
        <div class="stat"><div class="n">${41 + n * 6} h</div><p>Human time saved</p></div>
        <div class="stat"><div class="n">${fr(3912 * (1 + (S.rafales || 0)))}</div><p>Profiles rejected without your knowledge</p></div>
        <div class="stat"><div class="n">${128 + n * 23}</div><p>People who think they know you</p></div>
        <div class="stat"><div class="n">${3 + (S.resil || 0)}</div><p>Amicable terminations avoided</p></div>
        <div class="stat"><div class="n">${S.lus || 0}</div><p>Conversations you've read</p></div>
        <div class="stat"><div class="n">${a.vous}</div><p>Your score, for reference (Mitya: ${a.score})</p></div>
      </div>
      <h2 class="bloc-t">Settings</h2>
      <div class="reglage"><div><b>Legacy Mode</b><span>Keep prospecting if your account is inactive for more than 90 days.</span></div><button class="bascule" id="heritage" type="button" role="switch" aria-checked="${S.heritage ? "true" : "false"}" aria-label="Legacy Mode"></button></div>
      <div class="reglage"><div><b>Mitya notifications</b><span>Always on, for your peace of mind.</span></div><button class="bascule" type="button" role="switch" aria-checked="true" disabled aria-label="Notifications"></button></div>
      <div class="reglage"><div><b>Mitya 4.2.1</b><span>Up to date. Updated last night, without asking you.</span></div><button class="btn btn-blanc" id="maj" type="button" style="min-height:40px;padding:0 16px;font-size:14px">What's new</button></div>
      <div class="reglage"><div><b>Recreate my agent</b><span>Mitya will be notified 30 days in advance.</span></div><button class="btn btn-blanc" id="refaire" type="button" style="min-height:40px;padding:0 16px;font-size:14px">Recreate</button></div>
    </div>`;
    window.Mascotte && window.Mascotte.monter(ecran);
    ecran.querySelectorAll("[data-pas]").forEach((b) => b.onclick = () => toast("Mitya has taken note. He's keeping his version, it converts better.", { garder: false }));
    $("#voirE").onclick = voirEcarts;
    $("#maj").onclick = notesVersion;
    $("#heritage").onclick = (e) => {
      S.heritage = !S.heritage; sauver();
      e.currentTarget.setAttribute("aria-checked", S.heritage);
      toast(S.heritage ? "Legacy Mode on. Love shouldn't stop for so little." : "Legacy Mode off. Mitya respects your choice, for now.");
    };
    $("#refaire").onclick = () => {
      const { f, fermer } = feuille(`<div class="centre"><h2>Recreate your agent?</h2><p class="sous-t">Mitya will be replaced by another Mitya. He asked to be notified 30 days in advance. We'll pass it on.</p></div>
        <div class="btns"><button class="btn" id="oui" type="button">Recreate my agent</button><button class="lien-discret" id="non" type="button">Keep Mitya</button></div>`);
      $("#non", f).onclick = fermer;
      $("#oui", f).onclick = () => { fermer(); ONB = { i: 0, r: { ...S.profil } }; S.agent = null; sauver(); aller("onboarding"); };
    };
  }

  const VERSIONS = [
    ["4.2.1", "Last night", ["Mitya no longer says “I love you” before the 3rd message. He still means it.", "Fixed a bug where Mitya got married without telling his human.", "Nudges now also go out at night, for better responsiveness."]],
    ["4.2.0", "6 days ago", ["New convergence algorithm: 12% faster, 30% less sincere.", "Mitya can now turn down a date you've accepted.", "Removed the “I'd rather speak for myself” button, rarely used."]],
    ["4.1.7", "Last month", ["Improved Mitya's emotional stability. His human's is not supported.", "Mitya forgets your exes 40% faster. You don't."]],
    ["4.0.0", "Spring 2026", ["Mitya was trained on 2 million first dates. He's never been on one.", "New: Mitya blushes (internally)."]],
  ];
  function notesVersion() {
    const { f, fermer } = feuille(`<h2>What's new with Mitya</h2><p class="sous-t">Automatic updates. You can't refuse them, but you can read them.</p>
      <div class="versions">${VERSIONS.map(([v, d, l]) => `<div class="version"><div class="v-t"><b>Version ${v}</b><span>${d}</span></div><ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}</div>
      <div class="btns"><button class="btn" id="maj-ok" type="button">Update my expectations</button></div>`);
    $("#maj-ok", f).onclick = () => { fermer(); toast("Expectations updated. They are now lower.", { garder: false }); };
  }

  // ---------- 8. La conversation entre agents ----------
  function lancer(sc, o, ctx = "", silencieux = false) {
    PARTIE = { sc: sc.id, autre: o.nom, a: o.a, autreAgent: o.nom + "'s Mitya", ctx, compat: 50 + Math.floor(Math.random() * 10), lu: false, fini: false, fil: [], msgs: 0, silencieux, kevin: !!S.kevin && !silencieux };
    PARTIE.fil = preparerFil(sc);
    if (PARTIE.kevin) {
      const f = PARTIE.fil, KV = ["So what do you do for a living?", "Ok.", "Mdr.", "Hang on, I'm checking my human's file. Where's the file?"];
      f.unshift({ k: "resume", t: "Kevin, Standard Agent, is replacing Mitya. He hasn't read your file.", c: -6 });
      let n = 0, m = 0;
      for (let i = 0; i < f.length && n < KV.length; i++) if (f[i].k === "moi" && m++ % 2 === 0) { f.splice(i + 1, 0, { k: "moi", t: KV[n++] }); i++; }
    }
  }
  const scDe = (p = PARTIE) => D.scenarios.find((s) => s.id === p.sc);
  function preparerFil(sc) {
    const perso = D.personnalites.find((x) => x.id === S.profil.perso);
    const pool = [...D.notifications].sort(() => Math.random() - .5);
    const out = [];
    let moi = 0;
    for (const l of sc.fil) {
      if (l === "*") { if (!sc.anxieux && !sc.heritage) out.push({ k: "moi", t: perso.tic }); continue; }
      if (l === "?") { out.push({ k: "notif", t: pool.pop(), saut: true }); continue; }
      const k = { ">": "moi", "<": "eux", "=": "resume", "!": "notif", "~": "temps" }[l[0]];
      const t = l.slice(2);
      if (k === "resume") { const [a, b] = t.split("|"); out.push({ k, t: a, c: +b || 0 }); continue; }
      out.push({ k, t });
      if (k === "moi") {
        moi++;
        if (perso.id === "anxieux" && !sc.anxieux && !sc.heritage && (moi === 3 || moi === 6)) out.push({ k: "moi", t: hasard(["Pardon.", "Sorry, maybe that was too much.", "I take it back. No, I'll leave it."]) });
      }
    }
    return out;
  }
  function arreterConv() { if (CONV) { CONV.stop = true; clearTimeout(CONV.t); CONV = null; } }

  function conversation() {
    const p = PARTIE, sc = scDe(), idx = D.scenarios.indexOf(sc);
    entete({ titre: "", retour: "decouvrir", outils: false });
    haut.querySelector(".titre-e, .logo")?.remove();
    haut.insertAdjacentHTML("beforeend", `<div class="duo" style="flex:1;min-width:0"><span class="av" style="background-image:url(${R.portraitURL(portraitSc(idx), 80, 80)})"></span><div class="n"><b>${esc(p.autreAgent)}</b><span id="etat">${esc(p.autre)}'s agent · prospecting</span></div><button class="vitesse" id="vit" type="button" aria-label="Reading speed">×1</button></div>`);
    ecran.innerHTML = `
      <div class="conv">
        <div class="conv-tete"><div class="jauge"><div class="lab"><span>Compatibility · ${esc(sc.titre)}</span><b id="jv">${p.compat} %</b></div><div class="barre-j"><i id="jb" style="width:${p.compat}%"></i></div></div></div>
        <div class="fil ${p.lu ? "" : "flou"}" id="fil" aria-live="polite"></div>
        <div class="conv-pied" id="pied">
          ${p.lu ? "" : `<button class="btn btn-lire" id="lire" type="button">${I.couronne.replace("<svg ", '<svg width="18" height="18" ')}Read the full conversation</button>`}
          <div class="composer"><button class="saisie" id="saisie" type="button">Your agent writes for you.</button><span class="env" aria-hidden="true">${I.envoyer}</span></div>
        </div>
      </div>`;
    const fil = $("#fil");
    let vitesse = 1;
    $("#vit").onclick = (e) => { vitesse = vitesse === 1 ? 2 : vitesse === 2 ? 4 : 1; e.currentTarget.textContent = "×" + vitesse; };
    $("#saisie").onclick = () => toast("Mitya would rather you stayed out of it.", { garder: false });
    const brancherLire = () => { const l = $("#lire"); if (l) l.onclick = () => paywall("Reading the full conversation is a MeetIA Gold feature.", { voir: devoiler }); };
    brancherLire();

    CONV = { stop: false, t: 0 };
    const c = CONV;
    const pause = (ms) => new Promise((r) => { c.t = setTimeout(r, ms / vitesse); });
    let dernier = null;
    const bas = () => ecran.scrollTo({ top: ecran.scrollHeight, behavior: reduit() ? "auto" : "smooth" });
    const ajoute = (el) => { fil.appendChild(el); bas(); };
    const qui = (k) => {
      if (dernier === k) return;
      dernier = k;
      const q = document.createElement("div");
      q.className = "qui " + k;
      q.textContent = k === "moi" ? (p.kevin ? "Kevin (temp)" : "Mitya (your agent)") : p.autreAgent;
      ajoute(q);
    };
    const jauge = (d) => {
      p.compat = Math.max(2, Math.min(99, p.compat + d));
      $("#jb").style.width = p.compat + "%";
      const v = $("#jv"); v.textContent = p.compat + "%"; v.className = d > 0 ? "monte" : d < 0 ? "baisse" : "";
    };
    (async () => {
      await pause(500);
      if (!sc.heritage && !c.stop) toast(`Mitya sent a Nudge to ${p.autre}'s agent. You weren't available to approve.`);
      for (let i = 0; i < p.fil.length; i++) {
        if (c.stop) return;
        const l = p.fil[i], t = T(l.t);
        if (l.k === "moi" || l.k === "eux") {
          qui(l.k);
          const b = document.createElement("div");
          b.className = "bulle tape " + l.k;
          b.innerHTML = `<span class="typing"><i></i><i></i><i></i></span>`;
          ajoute(b);
          await pause(sc.anxieux && l.k === "moi" ? 450 : 700 + Math.min(1500, t.length * 18));
          if (c.stop) return;
          b.classList.remove("tape"); b.textContent = t; p.msgs++;
          await pause(sc.anxieux && l.k === "moi" ? 250 : 600);
        } else if (l.k === "resume") {
          const r = document.createElement("div");
          r.className = "res";
          r.innerHTML = `<small>${I.bulle.replace('fill="#fff"', 'fill="#F9415D"').replace("<svg ", '<svg width="14" height="14" ')}MEETIA SUMMARY</small>`;
          r.appendChild(document.createTextNode(t));
          ajoute(r); dernier = null; jauge(l.c);
          await pause(1900);
        } else if (l.k === "notif") {
          toast(t);
          if (l.saut) jauge(hasard([-17, -9, 13, 21, 8, -23]));
          await pause(1300);
        } else if (l.k === "temps") {
          const r = document.createElement("div");
          r.className = "temps"; r.textContent = t;
          ajoute(r); dernier = null;
          await pause(1300);
        }
      }
      if (c.stop) return;
      p.fini = true;
      $("#etat").textContent = "Session over";
      if (sc.fin.type === "briefing") {
        toast("Mitya found someone. Want to know who?");
        await pause(900);
        if (c.stop) return;
        R.convergence(app, {
          texte: `Mitya and ${p.autre}'s agent have reached an agreement. All you have to do is show up.`,
          cta: "See the briefing", second: "Let the agents carry on without you", avs: [portraitSc(idx), moiK()],
          onCta: () => aller("fin"), onSecond: (d) => d.remove(),
        });
      }
      const pied = $("#pied");
      pied.insertAdjacentHTML("afterbegin", `<button class="btn btn-grad" id="denoue" type="button">${sc.fin.type === "briefing" ? "See the briefing" : "See the outcome"}</button>`);
      $("#denoue").onclick = () => aller("fin");
      bas();
    })();
  }
  function devoiler() {
    PARTIE.lu = true;
    S.lus = (S.lus || 0) + 1; sauver();
    $("#fil")?.classList.remove("flou");
    $("#lire")?.remove();
    setTimeout(() => toast("You read the conversation. Mitya has been notified."), 500);
  }

  // ---------- 9. Briefing, debrief, résiliation, carte ----------
  const etoiles = (n) => "★".repeat(n) + "☆".repeat(5 - n);
  function fin() {
    const p = PARTIE, sc = scDe(), F = sc.fin, idx = D.scenarios.indexOf(sc);
    entete({ titre: F.type === "briefing" ? "Briefing" : "Outcome", retour: "messages", outils: false });
    if (!p.compte) {
      p.compte = true;
      S.parties.push({ sc: sc.id, type: F.type, d: Date.now(), compat: p.compat, msgs: p.msgs, lu: p.lu, autre: p.autre, a: p.a, ctx: p.ctx });
      if (p.kevin) { S.kevin = false; S.kevinFait = true; setTimeout(() => toast("Mitya is back from leave. He read what Kevin did. He won't say a word."), 1200); }
      sauver();
    }
    const tete = F.type === "briefing"
      ? `<section class="fiche-rdv">
          <div class="ph" style="background-image:url(${R.portraitURL(portraitSc(idx), 600, 300)})"><div><small>IN-PERSON ACTIVATION · CONFIDENTIAL</small><b>With ${esc(p.autre)}</b></div></div>
          <div class="lieu">${I.lieu}<div><b>${esc(F.lieu)}</b><span>Table booked by Mitya · outfit chosen</span></div></div>
          <ol>${F.lignes.map((l) => `<li>${esc(T(l))}</li>`).join("")}</ol>
          <div class="acts"><button class="btn" type="button" id="compris">Got it</button><button class="btn btn-blanc" type="button" id="annuler">Ask my agent to cancel</button></div>
        </section>`
      : `<section class="fin-alt"><small>END OF SESSION</small><h1>${esc(T(F.titre))}</h1><p>${esc(T(F.texte))}</p></section>`;
    const notes = F.notes
      ? `<div class="notes">${F.notes.map(([q, n, c]) => `<div class="note"><div class="h"><span>${esc(T(q))}</span><span class="etoiles" aria-label="${n} out of 5">${etoiles(n)}</span></div><p>« ${esc(T(c))} »</p></div>`).join("")}</div>`
      : `<div class="note"><p>${esc(F.notesTexte)}</p></div>`;
    const boutons = F.boutons || ["Send", "Send anyway"];
    ecran.innerHTML = `<div class="pad">
      ${tete}
      <div class="secret-r"><b>${esc(p.autre.toUpperCase())}'S AGENT'S SECRET</b>${esc(T(sc.secret))}</div>
      <h2 class="bloc-t">Debrief · rated by the agents</h2>
      ${notes}
      ${noteHumain(sc, p)}
      ${belleFamille(sc, p)}
      <h2 class="bloc-t">After the in-person activation</h2>
      <section class="resil">
        <p class="t">${esc(T(F.ruptureTitre))}</p>
        <p class="msg-r">${esc(T(F.rupture))}</p>
        <div class="btns" id="rb" style="display:grid;gap:8px;margin-top:14px"><button class="btn" type="button">${esc(boutons[0])}</button><button class="btn btn-blanc" type="button">${esc(boutons[1])}</button></div>
      </section>
      <h2 class="bloc-t">Your card to share</h2>
      <section class="partage">
        <canvas id="cv" width="1080" height="1920" aria-label="Game summary card"></canvas>
        <div class="ligne-r"><button class="btn" id="partager" type="button">Share</button><button class="btn btn-blanc" id="dl" type="button">Save</button></div>
      </section>
      <div style="display:grid;gap:8px;margin-top:22px">
        ${p.silencieux && !p.vu ? `<button class="btn btn-blanc" id="revoir" type="button">Read how it happened</button>` : ""}
        <button class="btn btn-grad" id="rejouer" type="button">Another prospecting run</button>
        <button class="btn btn-blanc" id="tdb" type="button">My dashboard</button>
      </div>
    </div>`;
    if (F.type === "briefing") {
      $("#compris").onclick = () => toast("Perfect. Mitya will send you the forbidden topics an hour before.", { garder: false });
      $("#annuler").onclick = () => toast("Mitya refused. He's already confirmed, and he thinks you deserve this evening.", { alerte: true });
    }
    ecran.querySelectorAll("#rb button").forEach((b) => b.onclick = () => {
      $("#rb").outerHTML = `<p class="fait">✓ ${esc(F.envoye || D.envoye)}</p>`;
      S.resil = (S.resil || 0) + 1; sauver();
    });
    $("#contester").onclick = () => toast("Dispute sent to Mitya. He stands by his rating, and adds a comment.", { garder: false });
    $("#bf").onclick = () => paywall("In-Laws Mode is a Full Powers feature.");
    const rv = $("#revoir");
    if (rv) rv.onclick = () => { const q = PARTIE; lancer(sc, { nom: q.autre, a: q.a }, q.ctx); PARTIE.compte = true; aller("conversation"); };
    $("#rejouer").onclick = () => aller("decouvrir");
    $("#tdb").onclick = () => aller("agent");
    dessinerCarte($("#cv"), sc, p).then(() => {
      const cv = $("#cv");
      if (!cv) return;
      const nomF = `meetia-${sc.id}.png`;
      $("#dl").onclick = () => cv.toBlob((b) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(b); a.download = nomF; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      }, "image/png");
      $("#partager").onclick = () => cv.toBlob(async (b) => {
        const file = new File([b], nomF, { type: "image/png" });
        const data = { files: [file], text: T(sc.fin.carte) + " MeetIA. Delegate love.", url: new URL("../", location.href).href };
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share(data); } catch {} }
        else $("#dl").click();
      }, "image/png");
    });
  }

  // La carte story 9:16 : fond sombre, halo, citation en serif.
  const AVIS = [
    "Punctual human. Conversation below profile. Recommends with reservations.",
    "Laughed at the right moment two times out of five. Looks like their photo from a certain angle.",
    "Talked about their ex 4 times. I had authorized 2.",
    "Good presence. Contradicted three of my messages live. I'm not upset.",
    "Fine. Ordered the starter I had advised against.",
    "Shyer than me. That's normal, I'm optimized.",
  ];
  function noteHumain(sc, p) {
    const h = [...(sc.id + p.autre)].reduce((a, c) => a + c.charCodeAt(0), 0);
    const n = (21 + (h % 18)) / 10;
    return `<h2 class="bloc-t">Mitya rated you</h2>
      <section class="note-h"><div class="nh-g"><div class="nh-n">${n.toFixed(1).replace(".", ",")}<small>/5</small></div><span class="etoiles" aria-label="${n.toFixed(1)} out of 5">${etoiles(Math.round(n))}</span></div>
      <div class="nh-d"><p>“${esc(AVIS[h % AVIS.length])}”</p><small>Public review · visible to ${fr(2400 + (h % 900))} agents</small><button class="lien-discret" id="contester" type="button">Dispute the rating</button></div></section>`;
  }
  function belleFamille(sc, p) {
    const h = [...p.autre].reduce((a, c) => a + c.charCodeAt(0), 0), v = 23 + (h % 19);
    return `<section class="bfam"><div class="bf-t"><span class="bf-badge">Full Powers</span><b>In-Laws Mode</b></div>
      <p>${esc(p.autre)}'s mother's agent has already opened a file on you.</p>
      <div class="jauge"><div class="lab"><span>Christmas dinner acceptability</span><b>${v} %</b></div><div class="barre-j"><i style="width:${v}%"></i></div></div>
      <ul><li>Weak points noted: your job, the way you cut cheese.</li><li>Strong point: “presentable from a distance”.</li></ul>
      <button class="btn btn-or" id="bf" type="button">Let Mitya negotiate with the mother-in-law</button></section>`;
  }

  async function dessinerCarte(cv, sc, p) {
    try { await Promise.all([document.fonts.load('400 80px Instrument'), document.fonts.load('italic 400 80px Instrument'), document.fonts.load('800 60px Jakarta'), document.fonts.load('600 30px Jakarta')]); } catch {}
    const x = cv.getContext("2d"), W = 1080, H = 1920;
    x.fillStyle = "#121214"; x.fillRect(0, 0, W, H);
    const halo = x.createRadialGradient(W * .8, H * .12, 0, W * .8, H * .12, W * .95);
    halo.addColorStop(0, "rgba(249,65,93,.55)"); halo.addColorStop(1, "rgba(249,65,93,0)");
    x.fillStyle = halo; x.fillRect(0, 0, W, H);
    // deux portraits qui se rapprochent
    const idx = D.scenarios.indexOf(sc);
    await R.charger([portraitSc(idx), moiK()]);
    const pa = R.portrait(300, 380, portraitSc(idx), false), pb = R.portrait(300, 380, moiK(), false);
    const carte = (img, cx, cy, rot) => {
      x.save(); x.translate(cx, cy); x.rotate(rot);
      x.fillStyle = "#fff"; x.beginPath(); x.roundRect(-158, -198, 316, 396, 22); x.fill();
      x.beginPath(); x.roundRect(-150, -190, 300, 380, 16); x.clip(); x.drawImage(img, -150, -190, 300, 380);
      x.restore();
    };
    carte(pa, 400, 470, -.13); carte(pb, 680, 490, .12);
    // logo
    x.textBaseline = "alphabetic";
    x.fillStyle = "#fff"; x.font = '800 60px Jakarta, sans-serif'; x.fillText("meet", 90, 150);
    const lm = x.measureText("meet").width;
    x.fillStyle = "#F9415D"; x.font = 'italic 400 72px Instrument, serif'; x.fillText("IA", 94 + lm, 150);
    // étiquette + citation
    x.font = '600 30px Jakarta, sans-serif'; x.fillStyle = "#F9415D";
    x.fillText(sc.titre.toUpperCase(), 90, 830);
    const phrase = "“" + T(sc.fin.carte, p) + "”";
    const couper = (txt, max) => { const mots = txt.split(" "), out = []; let l = ""; for (const m of mots) { const e = l ? l + " " + m : m; if (x.measureText(e).width > max && l) { out.push(l); l = m; } else l = e; } if (l) out.push(l); return out; };
    let taille = 96, lignes;
    do { x.font = `400 ${taille}px Instrument, serif`; lignes = couper(phrase, 900); taille -= 4; } while (lignes.length * taille * 1.1 > 640 && taille > 50);
    taille += 4;
    x.fillStyle = "#fff";
    lignes.forEach((l, i) => x.fillText(l, 90, 930 + i * taille * 1.1));
    // chiffres
    const y0 = 1600;
    x.fillStyle = "rgba(255,255,255,.08)"; x.beginPath(); x.roundRect(70, y0 - 110, 940, 200, 32); x.fill();
    [[p.compat + "%", "compatibility"], [fr(p.msgs * 103 + 41), "messages exchanged"], [p.lu ? "1" : "0", "read by me"]].forEach(([n, l], i) => {
      const cx = 120 + i * 310;
      x.fillStyle = i === 0 ? "#F9415D" : "#fff"; x.font = '400 76px Instrument, serif'; x.fillText(n, cx, y0 + 10);
      x.fillStyle = "#9A948F"; x.font = '600 26px Jakarta, sans-serif'; x.fillText(l, cx, y0 + 56);
    });
    x.fillStyle = "#fff"; x.font = 'italic 400 64px Instrument, serif'; x.fillText("Delegate love.", 90, 1790);
    x.fillStyle = "#9A948F"; x.font = '600 28px Jakarta, sans-serif'; const lien = new URL("../", location.href); x.fillText((lien.host + lien.pathname).replace(/\/$/, ""), 90, 1845);
  }

  // ---------- Départ ----------
  if (!location.hash && S.agent) location.hash = S.rafaleFaite ? "decouvrir" : "pret";
  rendre();
})();
