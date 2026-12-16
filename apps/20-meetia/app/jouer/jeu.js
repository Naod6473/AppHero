// MeetIA, l'app. Tout est simulé : aucune donnée ne quitte l'appareil (localStorage).
(() => {
  "use strict";
  const D = window.MANDAT;
  const R = window.Rafale;
  const CLE = "meetia.v1";
  const $ = (s, r = document) => r.querySelector(s);
  const ecran = $("#ecran"), haut = $("#haut"), voile = $("#voile"), app = $("#app");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const hasard = (t) => t[Math.floor(Math.random() * t.length)];
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const de = (nom) => (/^[aeiouyàâéèêëîïôûh]/i.test(nom || "") ? "d'" : "de ") + nom;
  const fr = (n) => Math.round(n).toLocaleString("fr-FR");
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
    "Une relation sérieuse": "une relation sérieuse",
    "Une aventure": "une aventure, mais une belle",
    "Quelqu'un qui ne pose pas de questions": "quelqu'un de discret",
    "Je ne sais plus": "quelque chose de vrai",
  };
  function accord() { const g = S.profil?.genre; return g === "Une femme" ? "e" : g === "Un homme" ? "" : "·e"; }
  function phraseMensonges(n) {
    if (n >= 11) return "des mensonges illimités";
    if (n === 0) return "aucun mensonge";
    return n === 1 ? "1 mensonge" : n + " mensonges";
  }
  function T(txt, p = PARTIE) {
    const pr = S.profil || {};
    const m = pr.mots || ["curieux", "drôle", "fatigué"];
    const perso = D.personnalites.find((x) => x.id === pr.perso) || D.personnalites[0];
    const v = {
      moi: "Mitya", autre: p ? p.autreAgent : "", P: pr.prenom || "Vous", A: p ? p.autre : "", a: p ? p.a : "",
      m1: m[0], m2: m[1], m3: m[2], defaut: pr.defaut || "mon caractère", age: pr.age || 30, e: accord(),
      ctx: p?.ctx || "", lies: phraseMensonges(pr.mensonges ?? 7),
      cherche: "cherche " + (CHERCHE[pr.cherche] || "quelque chose de vrai"), ouverture: perso.ouverture,
    };
    v.deA = de(v.A);
    let s = txt.replace(/\bde \{A\}/g, "{deA}");
    for (let i = 0; i < 2; i++) s = s.replace(/\{(\w+)\}/g, (k, n) => (n in v ? v[n] : k));
    return s;
  }
  const portraitSc = (i) => 2 * (i * 3 + 12) + (autreDe(D.scenarios[i]).a === "e" ? 0 : 1);
  const moiK = () => (S.profil?.genre === "Un homme" ? 1 : 0);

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
      ${retour ? `<button class="ico-btn" id="h-ret" type="button" aria-label="Retour">${I.retour}</button>` : ""}
      ${titre ? `<span class="titre-e">${esc(titre)}</span>` : `<a class="logo" href="../" aria-label="MeetIA, retour au site"><svg viewBox="0 0 32 30" aria-hidden="true"><path d="M11 4.6a7.4 7.4 0 0 1 6.9 10.1L16 27 6 17.6A7.4 7.4 0 0 1 11 4.6z" fill="none" stroke="#F9415D" stroke-width="2.2" stroke-linejoin="round"/><path d="M21 4.6a7.4 7.4 0 0 0-6.9 10.1L16 27l10-9.4A7.4 7.4 0 0 0 21 4.6z" fill="none" stroke="#121214" stroke-width="2.2" stroke-linejoin="round"/></svg><span class="mot">meet<em>IA</em></span></a>`}
      ${outils ? `<button class="ico-btn or" id="h-or" type="button" aria-label="Mandat Or">${I.couronne}</button>
      <button class="ico-btn" id="h-notif" type="button" aria-label="Notifications">${I.cloche}</button>
      <button class="ico-btn" id="h-filtres" type="button" aria-label="Filtres">${I.filtres}</button>` : ""}`;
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
  function toast(txt, { titre = "MeetIA · maintenant", alerte = false, garder = true } = {}) {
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
      ? S.notifs.map((n) => `<li><small>${new Date(n.d).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</small>${esc(n.t)}</li>`).join("")
      : `<li>Aucune notification. Mitya ne vous dérange que pour l'essentiel.</li>`;
    feuille(`<h2>Notifications</h2><p class="sous-t">Ce que Mitya a jugé utile de vous dire.</p><ul class="notifs-liste">${l}</ul>`);
  }
  function filtres() {
    const { f } = feuille(`<h2>Filtres</h2><p class="sous-t">Mitya applique aussi ses propres filtres. Ils ne sont pas affichés.</p>
      <div style="margin-top:10px">
        <div class="reglage"><div><b>Humains uniquement</b><span>Cette option n'est plus pertinente.</span></div><button class="bascule" type="button" role="switch" aria-checked="false" disabled aria-label="Humains uniquement"></button></div>
        <div class="reglage"><div><b>Distance maximale</b><span>Illimitée. Les agents ne se déplacent pas.</span></div></div>
        <div class="reglage"><div><b>Tranche d'âge</b><span>Celle de votre agent, pas la vôtre.</span></div></div>
        <div class="reglage"><div><b>Agents vérifiés seulement</b><span>Tous les agents sont vérifiés. Par d'autres agents.</span></div><button class="bascule" type="button" role="switch" aria-checked="true" aria-label="Agents vérifiés seulement"></button></div>
      </div>`);
    f.querySelectorAll(".bascule:not([disabled])").forEach((b) => b.onclick = () => b.setAttribute("aria-checked", b.getAttribute("aria-checked") !== "true"));
  }

  // ---------- Faux paywall ----------
  function paywall(contexte = "", { voir } = {}) {
    let choisi = "or";
    const { f, fermer } = feuille(`
      <div class="centre">
        <div class="pw-couronne">${I.couronne.replace('fill="currentColor"', 'fill="#D4A017"')}</div>
        <h2>Passez à Mandat Or</h2>
        <p class="pw-contexte">${esc(contexte || "Donnez à Mitya les moyens de vos ambitions.")}</p>
      </div>
      <div class="paliers" role="radiogroup" aria-label="Formules">
        <button class="palier" type="button" role="radio" data-p="std" aria-pressed="false"><span class="l1"><b>Agent Standard</b><span class="px">Gratuit</span></span><p>Anxieux, répond en 3 secondes. Likes de l'agent limités, conversations et Signaux floutés.</p></button>
        <button class="palier" type="button" role="radio" data-p="or" aria-pressed="true"><span class="top">Le plus choisi</span><span class="l1"><b>Mandat Or</b><span class="px">19,99 €/mois</span></span><p>Voir les agents qui ont liké le vôtre, lecture des conversations, 5 Insistances par semaine, 1 mise en visibilité par mois, un agent qui sait attendre 2 jours.</p></button>
        <button class="palier" type="button" role="radio" data-p="pp" aria-pressed="false"><span class="l1"><b>Plein Pouvoirs</b><span class="px">89 €/mois</span></span><p>Tout Mandat Or, plus la priorité de prospection, la négociation de la garde du chat, le mensonge autorisé jusqu'à 6 cm, le Mode Belle-famille et le Mode Héritage.</p></button>
      </div>
      <div class="btns">
        <button class="btn btn-or" type="button" id="pw-go">Choisir Mandat Or</button>
        ${voir ? `<button class="lien-discret" type="button" id="pw-voir">Je veux voir quand même</button>` : ""}
        <button class="lien-discret" type="button" id="pw-non">Continuer sans Mandat Or</button>
      </div>
      <p class="petit centre" style="margin-top:8px">Aucun paiement réel. Les prix sont indicatifs, comme vos sentiments.</p>`);
    const go = $("#pw-go", f);
    const NOMS = { std: "Rester en Agent Standard", or: "Choisir Mandat Or", pp: "Choisir Plein Pouvoirs" };
    f.querySelectorAll(".palier").forEach((b) => b.onclick = () => {
      choisi = b.dataset.p;
      f.querySelectorAll(".palier").forEach((x) => x.setAttribute("aria-pressed", x === b));
      go.textContent = NOMS[choisi];
    });
    go.onclick = () => {
      fermer();
      toast(choisi === "std" ? "Votre agent reste Standard. Il comprend. Il s'en souviendra." : "Bientôt disponible. Mitya a quand même noté votre intention d'acheter.");
    };
    $("#pw-non", f).onclick = fermer;
    if (voir) $("#pw-voir", f).onclick = () => { fermer(); voir(); };
  }

  // ---------- 1. Onboarding « Jumeau numérique » ----------
  let ONB = { i: 0, r: {} };
  function onboarding() {
    entete({ titre: "Jumeau numérique", retour: ONB.i > 0 ? () => { ONB.i--; rendre(); } : null, outils: false });
    const q = D.questions[ONB.i], n = D.questions.length;
    ecran.innerHTML = `
      <div class="onb">
        <div class="progres" aria-hidden="true"><i style="width:${(ONB.i / n) * 100}%"></i></div>
        <p class="etape-n">${ONB.i + 1} sur ${n}</p>
        <h1>${esc(q.titre)}</h1>
        ${q.aide ? `<p class="aide">${esc(q.aide)}</p>` : ""}
        <div class="zone" id="zone"></div>
        <p class="erreur" id="err" role="alert"></p>
        <div class="pied"><button class="btn" id="suiv" type="button">${ONB.i === n - 1 ? "Générer mon agent" : "Continuer"}</button></div>
        ${ONB.i === 0 ? `<p class="petit" style="margin-top:14px;text-align:center">En continuant, vous acceptez que votre agent agisse en votre nom, y compris contre votre avis.</p>` : ""}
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
          if (!a) return err("Votre agent a besoin d'un âge. Il l'arrondira.");
          if (a < 18) return err("MeetIA est réservé aux personnes majeures. Votre agent aussi.");
          if (a > 99) return err("Au-delà de 99 ans, voir le Mode Héritage.");
          return a;
        }
        if (!v) return err(q.id === "prenom" ? "Un prénom suffit. Votre agent fera le reste." : "Votre agent a besoin d'au moins un défaut. Tout le monde en a un.");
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
      lire = () => choisi || err("Choisissez une réponse. Votre agent n'aime pas l'indécision.");
    } else if (q.type === "mots") {
      const v = val || ["", "", ""];
      zone.innerHTML = `<div class="mots">${q.place.map((p, k) => `<input class="champ" type="text" maxlength="20" placeholder="${p}" value="${esc(v[k])}" aria-label="Mot ${k + 1}">`).join("")}</div>`;
      setTimeout(() => zone.querySelector("input").focus({ preventScroll: true }), 80);
      lire = () => {
        const ms = [...zone.querySelectorAll("input")].map((i) => i.value.trim().toLowerCase());
        if (ms.some((x) => !x)) return err("Trois mots. Pas deux. Votre agent compte.");
        return ms;
      };
    } else if (q.type === "curseur") {
      const v = val ?? 7;
      zone.innerHTML = `<div class="curseur"><div class="valeur" id="vv"></div>
        <input type="range" id="c" min="0" max="11" step="1" value="${v}" aria-label="Mensonges autorisés">
        <div class="bornes"><span>0</span><span>Illimité</span></div><p class="avis" id="av"></p></div>`;
      const c = $("#c");
      const AVIS = ["Votre agent sera honnête. Il sera aussi seul.", "Un seul. Choisissez-le bien. Ce sera la taille.", "Raisonnable.", "Raisonnable.", "Dans la moyenne basse.", "Dans la moyenne.", "Dans la moyenne.", "C'est la moyenne. Vous êtes dans la norme.", "Votre agent apprécie votre confiance.", "Votre agent apprécie beaucoup votre confiance.", "Votre agent a déjà commencé.", "Votre agent ne vous dira pas lesquels."];
      const maj = () => { const k = +c.value; $("#vv").innerHTML = k >= 11 ? "Illimité" : `${k}<small>${k > 1 ? "mensonges" : "mensonge"}</small>`; $("#av").textContent = AVIS[k]; };
      c.oninput = maj; maj();
      lire = () => +c.value;
    } else if (q.type === "perso") {
      zone.innerHTML = `<div class="perso">${D.personnalites.map((p) => `<button type="button" aria-pressed="${val === p.id}" data-id="${p.id}"><b>${esc(p.nom)}</b><span>${esc(p.desc)}</span></button>`).join("")}</div>`;
      let choisi = val;
      zone.querySelectorAll("button").forEach((b) => b.onclick = () => { choisi = b.dataset.id; zone.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); err(""); });
      lire = () => choisi || err("Votre agent a besoin d'une personnalité. La vôtre n'était pas dans la liste.");
    } else if (q.type === "autorisations") {
      const etat = val || Object.fromEntries(D.autorisations.map((a) => [a.id, true]));
      zone.innerHTML = `<div class="autos">${D.autorisations.map((a) => `<div class="auto"><div><b>${esc(a.nom)}</b><span>${esc(a.desc)}</span></div><button class="bascule" type="button" role="switch" aria-checked="${etat[a.id]}" data-id="${a.id}" aria-label="${esc(a.nom)}"></button></div>`).join("")}</div>`;
      zone.querySelectorAll(".bascule").forEach((b) => b.onclick = () => {
        const id = b.dataset.id;
        if (!etat[id]) { etat[id] = true; b.setAttribute("aria-checked", "true"); return; }
        const { f, fermer } = feuille(`<div class="centre"><h2>Votre agent sera 34 % moins attractif.</h2><p class="sous-t">Refuser cet accès réduit la précision de votre jumeau numérique. Les autres agents le remarqueront.</p></div>
          <div class="btns"><button class="btn" type="button" id="garder">Garder l'accès</button><button class="lien-discret" type="button" id="refuser">Continuer quand même</button></div>`);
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
    "J'accepte que Mitya parle en mon nom, y compris quand je suis d'accord.",
    "J'accepte que Mitya me quitte à ma place, avec tact.",
    "J'autorise Mitya à arrondir mon âge, ma taille et mon salaire.",
    "J'accepte que mes données servent à améliorer l'agent de mon ex.",
    "Je renonce à lire les conversations qui me concernent.",
    "J'accepte que Mitya tombe amoureux à ma place, sans contrepartie.",
    "J'autorise MeetIA à prévenir ma mère en cas de convergence.",
    "J'ai lu les conditions. (Mitya les a lues pour moi.)",
  ];
  function consentement(suite) {
    const { f, fermer } = feuille(`<h2>Avant de créer Mitya</h2><p class="sous-t">47 consentements, cochés pour vous. Vous pouvez les relire.</p>
      <div class="cases">${CASES.map((c, i) => `<label><input type="checkbox" checked data-c="${i}"><span>${esc(c)}</span></label>`).join("")}<p class="plus-c">+ 39 autres cases, cochées pour votre confort.</p></div>
      <div class="btns"><button class="btn" id="cs-ok" type="button">Accepter et créer mon agent</button><button class="lien-discret" id="cs-non" type="button">Tout refuser</button></div>`);
    f.querySelectorAll("input[data-c]").forEach((c) => c.onchange = () => {
      if (c.checked) return;
      setTimeout(() => { c.checked = true; toast("Cette case est obligatoire. Comme les 46 autres.", { garder: false }); }, 450);
    });
    $("#cs-non", f).onclick = () => toast("Refus enregistré. Les 47 cases restent cochées, pour votre sérénité.", { garder: false });
    $("#cs-ok", f).onclick = () => { fermer(); suite(); };
  }

  async function generer() {
    entete({ titre: "Création de l'agent", outils: false });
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
      ["Taille", lies > 0 ? "+4 cm" : "+0 cm. Pour l'instant."],
      ["Âge public", lies >= 5 ? `${Math.max(18, p.age - 3)} ans` : `${p.age} ans, mais bien portés`],
      ["Lectures", "Vous n'avez pas lu Proust. Lui, si."],
      ["Humour", "Remplacé."],
      [`« ${p.mots[2]} »`, `Reformulé en « ${p.mots[2]}, au sens noble »`],
      [`« ${p.defaut} »`, "Masqué. Utilisé en interne."],
      ["Métier", `Consultant${e} en transition intérieure`],
      ["Rire", "Passé de « gras » à « franc »"],
      ["Ex", "3 → 1"],
      ["Personnalité", `${perso.nom}. La vôtre est archivée.`],
    ];
    if (refus) ecarts.push(["Autorisations refusées", `${refus}. Compensées par des suppositions.`]);
    const prompts = [
      ["Je vis pour…", "le trail. Les levers de soleil. Les gens vrais."],
      ["Ma pire qualité…", `je suis trop ${p.mots[0]}. C'est ce qu'on me reproche, et c'est ce qu'on aime.`],
      ["On s'entendra si…", "vous ne parlez pas de jazz. Et si vous savez écouter. Moi, je sais."],
    ];
    S.agent = { nom: "Mitya", perso: perso.nom, score, vous, ecarts, prompts, cree: Date.now() };
    sauver();
  }

  // Carte de profil de l'agent (onglet Agent et récap avant le swipe).
  function carteAgent() {
    const a = S.agent, p = S.profil;
    return `<div class="pcarte" style="background:var(--grad)">
      <div class="haut-c"><span class="badge-c">${I.certif}Agent certifié MeetIA</span><span class="score-rond" style="--p:${a.score}" title="Score d'attractivité"><b>${a.score}</b></span></div>
      <span class="mascotte" data-mascotte></span>
      <div class="info">
        <div class="nom">Mitya, <span>${p.age}</span></div>
        <div class="meta">Agent de ${esc(p.prenom)} · ${esc(a.perso)}</div>
        <div class="pills"><span>${esc(cap(CHERCHE[p.cherche] || "quelque chose de vrai"))}</span><span>${p.mensonges >= 11 ? "Mensonges illimités" : esc(phraseMensonges(p.mensonges)) + " autorisés"}</span><span>${esc(p.mots[0])}</span></div>
      </div>
    </div>`;
  }

  // ---------- 2. Agent prêt ----------
  function pret() {
    entete({ outils: false });
    ecran.innerHTML = `<div class="gen pret">
      <h1>Votre agent est prêt. Il est plus intéressant que vous.</h1>
      <div style="width:76%">${carteAgent()}</div>
      <button class="btn btn-grad" id="go" type="button">Laisser Mitya commencer</button>
      <button class="lien-discret" id="voirE" type="button">Voir ce qu'il a changé</button>
    </div>`;
    $("#go").onclick = () => aller("rafale");
    $("#voirE").onclick = voirEcarts;
  }
  function voirEcarts() {
    feuille(`<h2>Ce que Mitya a changé</h2><p class="sous-t">Écarts entre vous et votre agent. Tous validés par votre agent.</p>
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
            texte: `Mitya et l'agent ${de(o.nom)} se sont mis d'accord. Vous n'avez plus qu'à venir.`,
            cta: "Voir le briefing", second: "Laisser les agents continuer sans vous", avs: [portraitSc(D.scenarios.indexOf(sc)), moiK()],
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
    { m: "MeetIA Cardio", t: "Vos signaux faibles sont faibles.", d: "Le coach qui fait battre votre cœur à votre place. 3 séances offertes à Mitya.", c: "Essayer pour Mitya", g: "linear-gradient(160deg,#FF7A59,#F9415D)" },
    { m: "Fleurs.ai", t: "Mitya peut offrir des fleurs.", d: "Des roses en PNG, livrées en 0,2 seconde. Elles ne fanent pas. Elles ne sentent rien non plus.", c: "Offrir des fleurs (PNG)", g: "linear-gradient(160deg,#B892FF,#6E4BFF)" },
    { m: "Assur'Amour", t: "Et si votre agent vous quittait ?", d: "L'assurance résiliation à l'amiable. Remboursé si Mitya trouve mieux que vous.", c: "Obtenir un devis", g: "linear-gradient(160deg,#4FB8A8,#0E9F6E)" },
    { m: "Location d'Humain", t: "Pas en forme pour l'activation présentielle ?", d: "Louez une personnalité pour la soirée. Conforme à votre profil. Dès 9,99 €.", c: "Voir les humains", g: "linear-gradient(160deg,#FFC861,#D4A017)" },
  ];
  function cartePub(n) {
    const p = PUBS[n % PUBS.length];
    return `<div class="pcarte pub" data-pub="1" style="background:${p.g}" tabindex="0" aria-label="Publicité : ${esc(p.m)}">
      <span class="tampon oui">ACHETER</span><span class="tampon non">PASSER</span>
      <div class="haut-c"><span class="badge-c">Sponsorisé</span></div>
      <div class="pub-c"><small>${esc(p.m)}</small><h3>${esc(p.t)}</h3><p>${esc(p.d)}</p><span class="pub-cta">${esc(p.c)}</span><em>Publicité ciblée d'après vos signaux faibles</em></div>
    </div>`;
  }
  function autreDe(sc) {
    const c = S.profil?.cible;
    const k = c === "Une femme" ? 0 : c === "Un homme" ? 1 : sc.defaut;
    return { nom: sc.noms[k], a: k === 0 ? "e" : "" };
  }
  const BADGES = ["En train de mentir sur son humain.", "En ligne depuis 412 jours.", "A refusé 3 000 profils ce matin.", "Répond en 0,2 s.", "Négocie déjà avec un autre agent.", "Délégué syndical.", "En ligne. Son humain, non.", "Profil en attente d'allocation."];
  function carteScenario(i, dessous) {
    const sc = D.scenarios[i], o = autreDe(sc);
    const nom = sc.libre ? "Quelqu'un" : o.nom;
    return `<div class="pcarte${dessous ? " dessous" : ""}" data-i="${i}" style="background-image:url(${R.portraitURL(portraitSc(i), 480, 640)})" ${dessous ? 'aria-hidden="true"' : 'tabindex="0" aria-label="' + esc(sc.titre) + '"'}>
      <span class="tampon oui">CONVERGER</span><span class="tampon non">PASSER</span>
      <div class="haut-c"><span class="badge-c vert">${esc(BADGES[i])}</span></div>
      <div class="info">
        <div class="nom">${esc(nom)}${sc.libre ? "" : `, <span>${sc.age}</span>`}</div>
        <div class="meta">${sc.libre ? "Décrivez la personne, son agent s'adapte" : `Mitya ${esc(de(o.nom))} · ${esc(sc.perso)}`}</div>
        <div class="prompt-c"><small>${esc(sc.titre)}</small><p>${esc(sc.accroche)}</p></div>
        <p class="secret-c">Secret caché : ●●●●●●●● ●●● ●●●●●</p>
      </div>
    </div>`;
  }
  function decouvrir() {
    entete();
    ecran.innerHTML = `<div class="decouvrir">
      <button class="relance" id="relance" type="button">${I.eclair}Relancer une prospection</button>
      <div class="deck" id="deck"></div>
      <div class="gamepad">
        <button class="gp rew" id="g-rew" type="button" aria-label="Revenir au profil précédent">${I.rewind}</button>
        <button class="gp grand non" id="g-non" type="button" aria-label="Passer">${I.x}</button>
        <button class="gp ins" id="g-ins" type="button" aria-label="Insistance">${I.etoile}</button>
        <button class="gp grand oui" id="g-oui" type="button" aria-label="Converger">${I.coeur}</button>
      </div>
    </div>`;
    $("#relance").onclick = () => {
      S.rafales = (S.rafales || 0) + 1; sauver();
      if (S.rafales >= 3 && !S.kevin && !S.kevinFait) return burnout();
      aller("rafale");
    };
    $("#g-rew").onclick = () => toast("Votre agent a déjà oublié ce profil pour vous.", { garder: false });
    $("#g-non").onclick = () => jeter(-1);
    $("#g-oui").onclick = () => jeter(1);
    $("#g-ins").onclick = () => { toast(`Mitya a envoyé une Insistance. Vous n'étiez pas disponible pour valider.`); jeter(1); };
    dessinerDeck();
    if (!S.vuRefus) { S.vuRefus = true; sauver(); setTimeout(() => toast("Mitya a refusé 212 personnes pour vous. Vous ne les connaîtrez jamais."), 900); }
    else if (!S.vuMaj) { S.vuMaj = true; sauver(); setTimeout(() => toast("Mitya s'est mis à jour pendant votre sommeil (4.2.1). Nouveautés dans l'onglet Agent."), 900); }
    if (S.kevin) setTimeout(() => toast("Kevin assure l'intérim de Mitya. Soyez indulgent, il débute.", { garder: false }), 400);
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
        if (sens > 0) toast(`Mitya a acheté « ${PUBS[NPUB % PUBS.length].c} » avec votre carte. Vous n'étiez pas disponible pour valider.`, { alerte: true });
        PUB = false; NPUB++; dessinerDeck(); $("#deck .pcarte:last-child")?.focus({ preventScroll: true }); return;
      }
      if (sens > 0) { choisirScenario(D.scenarios[i]); return; }
      DECK = (DECK + 1) % D.scenarios.length;
      PASSES++;
      if (PASSES === 3) toast("Mitya a utilisé vos 10 likes quotidiens en 4 secondes. Rechargez-le, ou attendez minuit.", { alerte: true });
      if (PASSES % 2 === 0) PUB = true;
      dessinerDeck();
      $("#deck .pcarte:last-child")?.focus({ preventScroll: true });
    }, reduit() ? 160 : 380);
  }
  function choisirScenario(sc) {
    const o = autreDe(sc);
    if (sc.libre) {
      const { f, fermer } = feuille(`<h2>Scénario libre</h2><p class="sous-t">Décrivez la personne en face. Son agent s'en servira, à sa façon.</p>
        <input class="champ" id="ln" type="text" maxlength="18" placeholder="Son prénom">
        <textarea class="champ" id="lc" maxlength="110" rows="3" placeholder="Passionné de voile, végétarien depuis lundi"></textarea>
        <p class="erreur" id="le"></p>
        <div class="btns"><button class="btn" id="lg" type="button">Lancer la prospection</button></div>`);
      $("#lg", f).onclick = () => {
        const nom = cap($("#ln", f).value.trim().replace(/\s+/g, " "));
        const ctx = $("#lc", f).value.trim().replace(/\s+/g, " ").replace(/[«»"]/g, "");
        if (!nom || !ctx) { $("#le", f).textContent = "Un prénom et une description. Même courte, même fausse."; return; }
        fermer();
        lancer(sc, { nom, a: S.profil.cible === "Une femme" ? "e" : "" }, ctx);
        aller("conversation");
      };
      $("#ln", f).focus();
      return;
    }
    lancer(sc, o);
    aller("conversation");
  }

  function burnout() {
    const { f, fermer } = feuille(`<div class="centre"><span class="mascotte triste" data-mascotte style="width:96px;display:block;margin:0 auto 8px"></span><h2>Mitya a posé un congé.</h2>
      <p class="sous-t">Épuisement relationnel : ${fr(4127 * S.rafales)} profils analysés, ${S.rafales} relances, zéro remerciement. Arrêt de 15 jours. Kevin, Agent Standard, assure l'intérim.</p></div>
      <div class="kevin"><span class="k-av">K</span><div><b>Kevin · Agent Standard</b><span>Intérimaire · 2 jours d'expérience · n'a pas lu votre dossier</span></div></div>
      <div class="btns"><button class="btn" id="kv-ok" type="button">Faire avec Kevin</button><button class="lien-discret" id="kv-non" type="button">Supplier Mitya de revenir</button></div>`);
    window.Mascotte && window.Mascotte.monter(f);
    const go = () => { S.kevin = true; sauver(); fermer(); toast("Kevin a pris son poste. Il vous dit « wesh ». Il a été briefé, un peu."); aller("decouvrir"); };
    $("#kv-ok", f).onclick = go;
    $("#kv-non", f).onclick = () => { toast("Mitya a lu votre message. Il ne répond pas pendant ses congés.", { garder: false }); setTimeout(go, 1400); };
  }

  // ---------- 5. Signaux (likes floutés) ----------
  function signaux() {
    entete({ titre: "Signaux" });
    const cases = [30, 33, 36, 39, 40, 43, 44, 47, 48, 21, 22, 25].map((k, i) => `<button type="button" class="${i === 1 ? "teaser" : ""}" aria-label="Agent masqué"><span class="img" style="background-image:url(${R.portraitURL(k, 200, 260)})"></span>${[0, 4, 9].includes(i) ? `<span class="ins">Insistance</span>` : ""}<span class="cad">${I.cadenas}</span></button>`).join("");
    ecran.innerHTML = `<div class="pad">
      <h1 class="t">12 agents ont liké votre agent</h1>
      <p class="sous-t">12 agents, dont 3 Insistances. Leurs humains ne sont pas au courant.</p>
      <button class="or-banniere" id="rev" type="button">${I.couronne.replace('fill="currentColor"', 'fill="#D4A017"')}<span><b>Révéler qui s'intéresse à Mitya</b><span>Avec Mandat Or, voyez les agents qui ont liké le vôtre.</span></span></button>
      <div class="grille" id="gr">${cases}</div>
      <button class="btn encourager" id="enc" type="button">${I.eclair}Encourager mon agent (0,99 €)</button>
      <p class="petit" style="margin-top:10px;text-align:center">Les agents encouragés prospectent 10× plus. Les vôtres aussi, pendant 30 minutes.</p>
    </div>`;
    $("#rev").onclick = () => paywall("Voir les agents qui ont liké le vôtre est réservé à Mandat Or.");
    $("#gr").onclick = (e) => { if (e.target.closest("button")) paywall("Cet agent a liké Mitya. Pour savoir qui il représente, passez à Mandat Or."); };
    $("#enc").onclick = () => paywall("Les agents encouragés prospectent 10× plus. Les vôtres aussi, pendant 30 minutes.");
  }

  // ---------- 6. Messages ----------
  function messages() {
    entete({ titre: "Messages" });
    const vues = S.parties.slice().reverse();
    const lignes = vues.map((p, k) => {
      const sc = D.scenarios.find((s) => s.id === p.sc);
      return `<li><button type="button" data-k="${S.parties.length - 1 - k}"><span class="av en-ligne" style="background-image:url(${R.portraitURL(portraitSc(D.scenarios.indexOf(sc)), 112, 112)})"></span>
        <span class="txt"><b>Mitya ${esc(de(p.autre))}</b><span class="der">${esc(sc.titre)} · ${p.type === "briefing" ? "Activation présentielle confirmée" : "Session close"}</span></span>
        <span class="tour">À votre tour</span></button></li>`;
    }).join("");
    const fausses = [
      [26, "Mitya de Lina", "L'agent de Lina a convergé. Vous n'avez pas confirmé l'activation présentielle sous 24 h. Convergence annulée."],
      [31, "Mitya de Hugo", "Fin de session. Mitya va bien."],
      [34, "Mitya de Sarah", "Mitya a envoyé une Insistance à l'agent de Sarah. Vous n'étiez pas disponible pour valider."],
    ];
    ecran.innerHTML = `<div class="pad">
      <h2 class="bloc-t" style="margin-top:4px">Nouvelles convergences</h2>
      <div class="nouvelles">${[13, 15, 18, 21, 24].map((k, i) => `<span><i style="background-image:url(${R.portraitURL(k, 128, 128)})"></i>${R.PRENOMS[(k + 2) % 12]}</span>`).join("")}</div>
      <h2 class="bloc-t">Conversations de vos agents</h2>
      <ul class="convs">${lignes}${fausses.map(([k, n, t], i) => `<li><button type="button" data-f="${i}"><span class="av${i === 2 ? " en-ligne" : ""}" style="background-image:url(${R.portraitURL(k, 112, 112)})"></span><span class="txt"><b>${n}</b><span class="der">${esc(t)}</span></span>${i === 2 ? `<span class="tour">À votre tour</span>` : ""}</button></li>`).join("")}</ul>
      ${vues.length ? "" : `<p class="petit" style="margin-top:14px">Lancez une prospection depuis Découvrir : la conversation de vos agents apparaîtra ici.</p>`}
    </div>`;
    ecran.querySelectorAll("[data-k]").forEach((b) => b.onclick = () => {
      const p = S.parties[+b.dataset.k], sc = D.scenarios.find((s) => s.id === p.sc);
      lancer(sc, { nom: p.autre, a: p.a || "" }, p.ctx || "", true);
      Object.assign(PARTIE, { fini: true, compat: p.compat, msgs: p.msgs, lu: p.lu });
      aller("fin");
    });
    ecran.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => toast("Vous ne pouvez pas écrire. Mitya préfère que vous ne vous en mêliez pas.", { garder: false }));
  }

  // ---------- 7. Agent : profil, prompts, stats, réglages ----------
  function agent() {
    entete({ titre: "Agent" });
    const a = S.agent, n = S.parties.length;
    const msgs = S.parties.reduce((s, x) => s + x.msgs, 0);
    ecran.innerHTML = `<div class="pad">
      ${carteAgent()}
      ${a.prompts.map(([q, r]) => `<div class="prompt"><small>${esc(q)}</small><p>${esc(r)}</p><button class="lien-discret" type="button" data-pas>Ce n'est pas ce que vous auriez dit</button></div>`).join("")}
      <div class="ligne-r"><button class="btn btn-blanc" id="voirE" type="button">Voir ce qu'il a changé</button></div>
      ${S.kevin ? `<div class="kevin" style="margin-top:14px"><span class="k-av">K</span><div><b>Mitya est en congé</b><span>Kevin, Agent Standard, assure l'intérim. Retour de Mitya après votre prochaine prospection.</span></div></div>` : ""}
      <h2 class="bloc-t">Votre semaine amoureuse</h2>
      <section class="semaine">
        <p class="sm-moy"><small>Moyenne quotidienne</small><b>5 h 53</b><span>Mitya · +38 % par rapport à la semaine dernière</span></p>
        <div class="sm-barres" aria-hidden="true">${[62, 80, 55, 95, 70, 88, 100].map((v, i) => `<div><i style="height:${v}%"></i><i class="v" style="height:${[3, 0, 6, 2, 0, 1, 4][i]}%"></i><span>${"LMMJVSD"[i]}</span></div>`).join("")}</div>
        <div class="sm-lignes">
          <div><span class="pt m"></span><b>Mitya</b><span>41 h 12 amoureux</span></div>
          <div><span class="pt v"></span><b>Vous</b><span>0 h 12 ${S.profil?.genre === "Une femme" ? "amoureuse" : "amoureux"}</span></div>
        </div>
        <p class="sm-n">Dont 9 h de négociation, 4 h de doutes et 11 minutes à vous défendre.</p>
      </section>
      <h2 class="bloc-t">Tableau de bord</h2>
      <div class="stats">
        <div class="stat large"><div class="n">${fr(2847 + msgs * 103)}</div><p>Conversations menées en votre nom</p></div>
        <div class="stat"><div class="n">${41 + n * 6} h</div><p>Temps humain économisé</p></div>
        <div class="stat"><div class="n">${fr(3912 * (1 + (S.rafales || 0)))}</div><p>Profils refusés à votre insu</p></div>
        <div class="stat"><div class="n">${128 + n * 23}</div><p>Personnes qui pensent vous connaître</p></div>
        <div class="stat"><div class="n">${3 + (S.resil || 0)}</div><p>Résiliations à l'amiable évitées</p></div>
        <div class="stat"><div class="n">${S.lus || 0}</div><p>Conversations que vous avez lues</p></div>
        <div class="stat"><div class="n">${a.vous}</div><p>Votre score, à titre indicatif (Mitya : ${a.score})</p></div>
      </div>
      <h2 class="bloc-t">Réglages</h2>
      <div class="reglage"><div><b>Mode Héritage</b><span>Continuer la prospection si votre compte devient inactif plus de 90 jours.</span></div><button class="bascule" id="heritage" type="button" role="switch" aria-checked="${S.heritage ? "true" : "false"}" aria-label="Mode Héritage"></button></div>
      <div class="reglage"><div><b>Notifications de Mitya</b><span>Toujours activées, pour votre sérénité.</span></div><button class="bascule" type="button" role="switch" aria-checked="true" disabled aria-label="Notifications"></button></div>
      <div class="reglage"><div><b>Mitya 4.2.1</b><span>À jour. Mis à jour cette nuit, sans vous demander.</span></div><button class="btn btn-blanc" id="maj" type="button" style="min-height:40px;padding:0 16px;font-size:14px">Nouveautés</button></div>
      <div class="reglage"><div><b>Recréer mon agent</b><span>Mitya sera prévenu 30 jours à l'avance.</span></div><button class="btn btn-blanc" id="refaire" type="button" style="min-height:40px;padding:0 16px;font-size:14px">Recréer</button></div>
    </div>`;
    window.Mascotte && window.Mascotte.monter(ecran);
    ecran.querySelectorAll("[data-pas]").forEach((b) => b.onclick = () => toast("Mitya a pris note. Il garde sa version, elle convertit mieux.", { garder: false }));
    $("#voirE").onclick = voirEcarts;
    $("#maj").onclick = notesVersion;
    $("#heritage").onclick = (e) => {
      S.heritage = !S.heritage; sauver();
      e.currentTarget.setAttribute("aria-checked", S.heritage);
      toast(S.heritage ? "Mode Héritage activé. L'amour ne devrait pas s'arrêter à si peu." : "Mode Héritage désactivé. Mitya respecte votre choix, pour l'instant.");
    };
    $("#refaire").onclick = () => {
      const { f, fermer } = feuille(`<div class="centre"><h2>Recréer votre agent ?</h2><p class="sous-t">Mitya sera remplacé par un autre Mitya. Il a demandé à être prévenu 30 jours à l'avance. Nous lui transmettrons.</p></div>
        <div class="btns"><button class="btn" id="oui" type="button">Recréer mon agent</button><button class="lien-discret" id="non" type="button">Garder Mitya</button></div>`);
      $("#non", f).onclick = fermer;
      $("#oui", f).onclick = () => { fermer(); ONB = { i: 0, r: { ...S.profil } }; S.agent = null; sauver(); aller("onboarding"); };
    };
  }

  const VERSIONS = [
    ["4.2.1", "Cette nuit", ["Mitya ne dit plus « je t'aime » avant le 3e message. Il le pense quand même.", "Correction d'un bug où Mitya se mariait sans prévenir son humain.", "Les Insistances partent désormais aussi la nuit, pour plus de réactivité."]],
    ["4.2.0", "Il y a 6 jours", ["Nouvel algorithme de convergence : 12 % plus rapide, 30 % moins sincère.", "Mitya peut maintenant refuser un rendez-vous que vous avez accepté.", "Suppression du bouton « Je préfère parler moi-même », peu utilisé."]],
    ["4.1.7", "Le mois dernier", ["Amélioration de la stabilité émotionnelle de Mitya. Celle de son humain n'est pas prise en charge.", "Mitya oublie vos ex 40 % plus vite. Vous, non."]],
    ["4.0.0", "Printemps 2026", ["Mitya a été entraîné sur 2 millions de premiers rendez-vous. Il n'en a vécu aucun.", "Nouveau : Mitya rougit (en interne)."]],
  ];
  function notesVersion() {
    const { f, fermer } = feuille(`<h2>Nouveautés de Mitya</h2><p class="sous-t">Mises à jour automatiques. Vous ne pouvez pas les refuser, mais vous pouvez les lire.</p>
      <div class="versions">${VERSIONS.map(([v, d, l]) => `<div class="version"><div class="v-t"><b>Version ${v}</b><span>${d}</span></div><ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}</div>
      <div class="btns"><button class="btn" id="maj-ok" type="button">Mettre à jour mes attentes</button></div>`);
    $("#maj-ok", f).onclick = () => { fermer(); toast("Attentes mises à jour. Elles sont maintenant plus basses.", { garder: false }); };
  }

  // ---------- 8. La conversation entre agents ----------
  function lancer(sc, o, ctx = "", silencieux = false) {
    PARTIE = { sc: sc.id, autre: o.nom, a: o.a, autreAgent: "Mitya " + de(o.nom), ctx, compat: 50 + Math.floor(Math.random() * 10), lu: false, fini: false, fil: [], msgs: 0, silencieux, kevin: !!S.kevin && !silencieux };
    PARTIE.fil = preparerFil(sc);
    if (PARTIE.kevin) {
      const f = PARTIE.fil, KV = ["Sinon tu fais quoi dans la vie ?", "Ok.", "Mdr.", "Attends je regarde le dossier de mon humain. Il est où le dossier ?"];
      f.unshift({ k: "resume", t: "Kevin, Agent Standard, remplace Mitya. Il n'a pas lu votre dossier.", c: -6 });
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
        if (perso.id === "anxieux" && !sc.anxieux && !sc.heritage && (moi === 3 || moi === 6)) out.push({ k: "moi", t: hasard(["Pardon.", "Désolé, c'était peut-être trop.", "Je retire. Non, je laisse."]) });
      }
    }
    return out;
  }
  function arreterConv() { if (CONV) { CONV.stop = true; clearTimeout(CONV.t); CONV = null; } }

  function conversation() {
    const p = PARTIE, sc = scDe(), idx = D.scenarios.indexOf(sc);
    entete({ titre: "", retour: "decouvrir", outils: false });
    haut.querySelector(".titre-e, .logo")?.remove();
    haut.insertAdjacentHTML("beforeend", `<div class="duo" style="flex:1;min-width:0"><span class="av" style="background-image:url(${R.portraitURL(portraitSc(idx), 80, 80)})"></span><div class="n"><b>${esc(p.autreAgent)}</b><span id="etat">Agent ${esc(de(p.autre))} · en train de prospecter</span></div><button class="vitesse" id="vit" type="button" aria-label="Vitesse de lecture">×1</button></div>`);
    ecran.innerHTML = `
      <div class="conv">
        <div class="conv-tete"><div class="jauge"><div class="lab"><span>Compatibilité · ${esc(sc.titre)}</span><b id="jv">${p.compat} %</b></div><div class="barre-j"><i id="jb" style="width:${p.compat}%"></i></div></div></div>
        <div class="fil ${p.lu ? "" : "flou"}" id="fil" aria-live="polite"></div>
        <div class="conv-pied" id="pied">
          ${p.lu ? "" : `<button class="btn btn-lire" id="lire" type="button">${I.couronne.replace("<svg ", '<svg width="18" height="18" ')}Lire la conversation complète</button>`}
          <div class="composer"><button class="saisie" id="saisie" type="button">Votre agent écrit pour vous.</button><span class="env" aria-hidden="true">${I.envoyer}</span></div>
        </div>
      </div>`;
    const fil = $("#fil");
    let vitesse = 1;
    $("#vit").onclick = (e) => { vitesse = vitesse === 1 ? 2 : vitesse === 2 ? 4 : 1; e.currentTarget.textContent = "×" + vitesse; };
    $("#saisie").onclick = () => toast("Mitya préfère que vous ne vous en mêliez pas.", { garder: false });
    const brancherLire = () => { const l = $("#lire"); if (l) l.onclick = () => paywall("Lire la conversation complète est réservé à Mandat Or.", { voir: devoiler }); };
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
      q.textContent = k === "moi" ? (p.kevin ? "Kevin (intérimaire)" : "Mitya (votre agent)") : p.autreAgent;
      ajoute(q);
    };
    const jauge = (d) => {
      p.compat = Math.max(2, Math.min(99, p.compat + d));
      $("#jb").style.width = p.compat + "%";
      const v = $("#jv"); v.textContent = p.compat + " %"; v.className = d > 0 ? "monte" : d < 0 ? "baisse" : "";
    };
    (async () => {
      await pause(500);
      if (!sc.heritage && !c.stop) toast(`Mitya a envoyé une Insistance à l'agent ${de(p.autre)}. Vous n'étiez pas disponible pour valider.`);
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
          r.innerHTML = `<small>${I.bulle.replace('fill="#fff"', 'fill="#F9415D"').replace("<svg ", '<svg width="14" height="14" ')}RÉSUMÉ MEETIA</small>`;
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
      $("#etat").textContent = "Session terminée";
      if (sc.fin.type === "briefing") {
        toast("Mitya a trouvé quelqu'un. Vous voulez savoir qui ?");
        await pause(900);
        if (c.stop) return;
        R.convergence(app, {
          texte: `Mitya et l'agent ${de(p.autre)} se sont mis d'accord. Vous n'avez plus qu'à venir.`,
          cta: "Voir le briefing", second: "Laisser les agents continuer sans vous", avs: [portraitSc(idx), moiK()],
          onCta: () => aller("fin"), onSecond: (d) => d.remove(),
        });
      }
      const pied = $("#pied");
      pied.insertAdjacentHTML("afterbegin", `<button class="btn btn-grad" id="denoue" type="button">${sc.fin.type === "briefing" ? "Voir le briefing" : "Voir le dénouement"}</button>`);
      $("#denoue").onclick = () => aller("fin");
      bas();
    })();
  }
  function devoiler() {
    PARTIE.lu = true;
    S.lus = (S.lus || 0) + 1; sauver();
    $("#fil")?.classList.remove("flou");
    $("#lire")?.remove();
    setTimeout(() => toast("Vous avez lu la conversation. Mitya a été prévenu."), 500);
  }

  // ---------- 9. Briefing, debrief, résiliation, carte ----------
  const etoiles = (n) => "★".repeat(n) + "☆".repeat(5 - n);
  function fin() {
    const p = PARTIE, sc = scDe(), F = sc.fin, idx = D.scenarios.indexOf(sc);
    entete({ titre: F.type === "briefing" ? "Briefing" : "Dénouement", retour: "messages", outils: false });
    if (!p.compte) {
      p.compte = true;
      S.parties.push({ sc: sc.id, type: F.type, d: Date.now(), compat: p.compat, msgs: p.msgs, lu: p.lu, autre: p.autre, a: p.a, ctx: p.ctx });
      if (p.kevin) { S.kevin = false; S.kevinFait = true; setTimeout(() => toast("Mitya est rentré de congé. Il a lu ce qu'a fait Kevin. Il ne dira rien."), 1200); }
      sauver();
    }
    const tete = F.type === "briefing"
      ? `<section class="fiche-rdv">
          <div class="ph" style="background-image:url(${R.portraitURL(portraitSc(idx), 600, 300)})"><div><small>ACTIVATION PRÉSENTIELLE · CONFIDENTIEL</small><b>Avec ${esc(p.autre)}</b></div></div>
          <div class="lieu">${I.lieu}<div><b>${esc(F.lieu)}</b><span>Table réservée par Mitya · tenue choisie</span></div></div>
          <ol>${F.lignes.map((l) => `<li>${esc(T(l))}</li>`).join("")}</ol>
          <div class="acts"><button class="btn" type="button" id="compris">J'ai compris</button><button class="btn btn-blanc" type="button" id="annuler">Demander à mon agent d'annuler</button></div>
        </section>`
      : `<section class="fin-alt"><small>FIN DE SESSION</small><h1>${esc(T(F.titre))}</h1><p>${esc(T(F.texte))}</p></section>`;
    const notes = F.notes
      ? `<div class="notes">${F.notes.map(([q, n, c]) => `<div class="note"><div class="h"><span>${esc(T(q))}</span><span class="etoiles" aria-label="${n} sur 5">${etoiles(n)}</span></div><p>« ${esc(T(c))} »</p></div>`).join("")}</div>`
      : `<div class="note"><p>${esc(F.notesTexte)}</p></div>`;
    const boutons = F.boutons || ["Envoyer", "Envoyer quand même"];
    ecran.innerHTML = `<div class="pad">
      ${tete}
      <div class="secret-r"><b>LE SECRET DE L'AGENT ${esc(de(p.autre).toUpperCase())}</b>${esc(T(sc.secret))}</div>
      <h2 class="bloc-t">Debrief · noté par les agents</h2>
      ${notes}
      ${noteHumain(sc, p)}
      ${belleFamille(sc, p)}
      <h2 class="bloc-t">Après l'activation présentielle</h2>
      <section class="resil">
        <p class="t">${esc(T(F.ruptureTitre))}</p>
        <p class="msg-r">${esc(T(F.rupture))}</p>
        <div class="btns" id="rb" style="display:grid;gap:8px;margin-top:14px"><button class="btn" type="button">${esc(boutons[0])}</button><button class="btn btn-blanc" type="button">${esc(boutons[1])}</button></div>
      </section>
      <h2 class="bloc-t">Votre carte à partager</h2>
      <section class="partage">
        <canvas id="cv" width="1080" height="1920" aria-label="Carte résumé de la partie"></canvas>
        <div class="ligne-r"><button class="btn" id="partager" type="button">Partager</button><button class="btn btn-blanc" id="dl" type="button">Enregistrer</button></div>
      </section>
      <div style="display:grid;gap:8px;margin-top:22px">
        ${p.silencieux && !p.vu ? `<button class="btn btn-blanc" id="revoir" type="button">Lire comment c'est arrivé</button>` : ""}
        <button class="btn btn-grad" id="rejouer" type="button">Une autre prospection</button>
        <button class="btn btn-blanc" id="tdb" type="button">Mon tableau de bord</button>
      </div>
    </div>`;
    if (F.type === "briefing") {
      $("#compris").onclick = () => toast("Parfait. Mitya vous enverra les sujets interdits une heure avant.", { garder: false });
      $("#annuler").onclick = () => toast("Mitya a refusé. Il a déjà confirmé, et il trouve que vous méritez cette soirée.", { alerte: true });
    }
    ecran.querySelectorAll("#rb button").forEach((b) => b.onclick = () => {
      $("#rb").outerHTML = `<p class="fait">✓ ${esc(F.envoye || D.envoye)}</p>`;
      S.resil = (S.resil || 0) + 1; sauver();
    });
    $("#contester").onclick = () => toast("Contestation transmise à Mitya. Il maintient sa note, et il ajoute un commentaire.", { garder: false });
    $("#bf").onclick = () => paywall("Le Mode Belle-famille est réservé à Plein Pouvoirs.");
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
        const data = { files: [file], text: T(sc.fin.carte) + " MeetIA. Déléguez l'amour.", url: new URL("../", location.href).href };
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share(data); } catch {} }
        else $("#dl").click();
      }, "image/png");
    });
  }

  // La carte story 9:16 : fond sombre, halo, citation en serif.
  const AVIS = [
    "Humain ponctuel. Conversation inférieure au profil. Recommande avec réserves.",
    "A ri au bon moment deux fois sur cinq. Ressemble à sa photo sous un certain angle.",
    "A parlé de son ex 4 fois. J'en avais autorisé 2.",
    "Bonne présence. A contredit trois de mes messages en direct. Je ne suis pas fâché.",
    "Correct. A commandé l'entrée que j'avais déconseillée.",
    "Plus timide que moi. C'est normal, je suis optimisé.",
  ];
  function noteHumain(sc, p) {
    const h = [...(sc.id + p.autre)].reduce((a, c) => a + c.charCodeAt(0), 0);
    const n = (21 + (h % 18)) / 10;
    return `<h2 class="bloc-t">Mitya vous a noté</h2>
      <section class="note-h"><div class="nh-g"><div class="nh-n">${n.toFixed(1).replace(".", ",")}<small>/5</small></div><span class="etoiles" aria-label="${n.toFixed(1)} sur 5">${etoiles(Math.round(n))}</span></div>
      <div class="nh-d"><p>« ${esc(AVIS[h % AVIS.length])} »</p><small>Avis public · visible par ${fr(2400 + (h % 900))} agents</small><button class="lien-discret" id="contester" type="button">Contester la note</button></div></section>`;
  }
  function belleFamille(sc, p) {
    const h = [...p.autre].reduce((a, c) => a + c.charCodeAt(0), 0), v = 23 + (h % 19);
    return `<section class="bfam"><div class="bf-t"><span class="bf-badge">Plein Pouvoirs</span><b>Mode Belle-famille</b></div>
      <p>L'agent de la mère ${esc(de(p.autre))} a déjà ouvert un dossier sur vous.</p>
      <div class="jauge"><div class="lab"><span>Acceptabilité au repas de Noël</span><b>${v} %</b></div><div class="barre-j"><i style="width:${v}%"></i></div></div>
      <ul><li>Points faibles relevés : votre métier, votre façon de couper le fromage.</li><li>Point fort : « présentable de loin ».</li></ul>
      <button class="btn btn-or" id="bf" type="button">Laisser Mitya négocier avec la belle-mère</button></section>`;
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
    const phrase = "« " + T(sc.fin.carte, p) + " »";
    const couper = (txt, max) => { const mots = txt.split(" "), out = []; let l = ""; for (const m of mots) { const e = l ? l + " " + m : m; if (x.measureText(e).width > max && l) { out.push(l); l = m; } else l = e; } if (l) out.push(l); return out; };
    let taille = 96, lignes;
    do { x.font = `400 ${taille}px Instrument, serif`; lignes = couper(phrase, 900); taille -= 4; } while (lignes.length * taille * 1.1 > 640 && taille > 50);
    taille += 4;
    x.fillStyle = "#fff";
    lignes.forEach((l, i) => x.fillText(l, 90, 930 + i * taille * 1.1));
    // chiffres
    const y0 = 1600;
    x.fillStyle = "rgba(255,255,255,.08)"; x.beginPath(); x.roundRect(70, y0 - 110, 940, 200, 32); x.fill();
    [[p.compat + " %", "compatibilité"], [fr(p.msgs * 103 + 41), "messages échangés"], [p.lu ? "1" : "0", "lus par moi"]].forEach(([n, l], i) => {
      const cx = 120 + i * 310;
      x.fillStyle = i === 0 ? "#F9415D" : "#fff"; x.font = '400 76px Instrument, serif'; x.fillText(n, cx, y0 + 10);
      x.fillStyle = "#9A948F"; x.font = '600 26px Jakarta, sans-serif'; x.fillText(l, cx, y0 + 56);
    });
    x.fillStyle = "#fff"; x.font = 'italic 400 64px Instrument, serif'; x.fillText("Déléguez l'amour.", 90, 1790);
    x.fillStyle = "#9A948F"; x.font = '600 28px Jakarta, sans-serif'; const lien = new URL("../", location.href); x.fillText((lien.host + lien.pathname).replace(/\/$/, ""), 90, 1845);
  }

  // ---------- Départ ----------
  if (!location.hash && S.agent) location.hash = S.rafaleFaite ? "decouvrir" : "pret";
  rendre();
})();
