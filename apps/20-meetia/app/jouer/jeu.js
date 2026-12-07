// MeetIA, l'app. Tout est simulé : aucune donnée ne quitte l'appareil (localStorage).
(() => {
  "use strict";
  const D = window.MANDAT;
  const CLE = "meetia.v1";
  const $ = (s, r = document) => r.querySelector(s);
  const ecran = $("#ecran");
  const voile = $("#voile");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const hasard = (t) => t[Math.floor(Math.random() * t.length)];
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const de = (nom) => (/^[aeiouyàâéèêëîïôûh]/i.test(nom || "") ? "d'" : "de ") + nom;
  const fr = (n) => Math.round(n).toLocaleString("fr-FR");

  // ---------- État ----------
  let S = charger();
  function charger() {
    try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; }
  }
  function sauver() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch {} }
  S.notifs = S.notifs || [];
  if (S.agent) S.agent.nom = "Mitya";
  S.parties = S.parties || [];

  // ---------- Textes ----------
  const CHERCHE = {
    "Une relation sérieuse": "une relation sérieuse",
    "Une aventure": "une aventure, mais une belle",
    "Quelqu'un qui ne pose pas de questions": "quelqu'un de discret",
    "Je ne sais plus": "quelque chose de vrai",
  };
  function accord() {
    const g = S.profil?.genre;
    return g === "Une femme" ? "e" : g === "Un homme" ? "" : "·e";
  }
  function phraseMensonges(n) {
    if (n >= 11) return "des mensonges illimités";
    if (n === 0) return "aucun mensonge";
    return n === 1 ? "1 mensonge" : n + " mensonges";
  }
  // Remplit les jetons d'un texte avec le profil et la partie en cours.
  function T(txt, p = PARTIE) {
    const pr = S.profil || {};
    const m = pr.mots || ["curieux", "drôle", "fatigué"];
    const perso = D.personnalites.find((x) => x.id === pr.perso) || D.personnalites[0];
    const v = {
      moi: S.agent?.nom || "Votre agent",
      autre: p ? p.autreAgent : "",
      P: pr.prenom || "Vous",
      A: p ? p.autre : "",
      a: p ? p.a : "",
      m1: m[0], m2: m[1], m3: m[2],
      defaut: pr.defaut || "mon caractère",
      age: pr.age || 30,
      e: accord(),
      ctx: p?.ctx || "",
      lies: phraseMensonges(pr.mensonges ?? 7),
      cherche: "cherche " + (CHERCHE[pr.cherche] || "quelque chose de vrai"),
      ouverture: perso.ouverture,
    };
    v.deA = de(v.A);
    let s = txt.replace(/\bde \{A\}/g, "{deA}");
    for (let i = 0; i < 2; i++) s = s.replace(/\{(\w+)\}/g, (k, n) => (n in v ? v[n] : k));
    return s;
  }

  // ---------- Navigation ----------
  const routes = { onboarding, profil, scenarios, conversation, fin, stats };
  function aller(r) { if (location.hash !== "#" + r) location.hash = r; else rendre(); }
  addEventListener("hashchange", rendre);
  function rendre() {
    arreterConv();
    let r = location.hash.slice(1) || "";
    if (!S.agent && r !== "onboarding") r = "onboarding";
    if (r === "conversation" && !PARTIE) r = "scenarios";
    if (r === "fin" && !PARTIE?.fini) r = S.agent ? "scenarios" : "onboarding";
    if (!routes[r]) r = "profil";
    const onglets = ["profil", "scenarios", "stats"].includes(r);
    $("#onglets").hidden = !onglets;
    ecran.classList.toggle("sans-onglets", !onglets);
    document.querySelectorAll(".onglets a").forEach((a) => a.classList.toggle("actif", a.dataset.o === r));
    ecran.innerHTML = "";
    ecran.className = ecran.className.replace(/\bentre\b/g, "").trim();
    void ecran.offsetWidth;
    ecran.classList.add("entre");
    scrollTo(0, 0);
    routes[r]();
  }

  // ---------- Feuilles ----------
  function feuille(html, auFermer) {
    voile.innerHTML = `<div class="feuille" role="dialog" aria-modal="true"><div class="poignee"></div>${html}</div>`;
    voile.hidden = false;
    const f = $(".feuille", voile);
    const fermer = () => { voile.hidden = true; voile.innerHTML = ""; voile.onclick = null; auFermer && auFermer(); };
    voile.onclick = (e) => { if (e.target === voile) fermer(); };
    const focus = f.querySelector("button, input, textarea");
    focus && setTimeout(() => focus.focus(), 50);
    return { f, fermer };
  }
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !voile.hidden) voile.click(); });

  // ---------- Notifications ----------
  function toast(txt, titre = "MeetIA · maintenant") {
    const z = $("#toasts");
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = `<span class="pt"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C9A227" stroke-width="2" stroke-linecap="round"><path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/></svg></span><div><small>${esc(titre)}</small>${esc(txt)}</div>`;
    z.appendChild(t);
    while (z.children.length > 2) z.firstChild.remove();
    setTimeout(() => { t.classList.add("sort"); setTimeout(() => t.remove(), 400); }, 4200);
    S.notifs.unshift({ t: txt, d: Date.now() });
    S.notifs = S.notifs.slice(0, 40);
    S.nonLues = (S.nonLues || 0) + 1;
    sauver();
    badge();
  }
  function badge() {
    const b = $("#badge-n");
    b.hidden = !S.nonLues;
    b.textContent = S.nonLues > 9 ? "9+" : S.nonLues;
  }
  $("#cloche").onclick = () => {
    S.nonLues = 0; sauver(); badge();
    const l = S.notifs.length
      ? S.notifs.map((n) => `<li><small>${new Date(n.d).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</small>${esc(n.t)}</li>`).join("")
      : `<li>Aucune notification. Mitya ne vous dérange que pour l'essentiel.</li>`;
    feuille(`<h2>Notifications</h2><p class="sous-t">Ce que Mitya a jugé utile de vous dire.</p><ul class="notifs-liste">${l}</ul>`);
  };
  badge();

  // ---------- 1. Onboarding ----------
  let ONB = { i: 0, r: {} };
  function onboarding() {
    if (S.agent && !ONB.refaire) { ONB = { i: 0, r: {}, refaire: true }; }
    const q = D.questions[ONB.i];
    const n = D.questions.length;
    ecran.innerHTML = `
      <div class="progres" aria-hidden="true"><i style="width:${(ONB.i / n) * 100}%"></i></div>
      <div class="etape-n"><span>Jumeau numérique</span><span>${ONB.i + 1} / ${n}</span></div>
      <section class="question carte">
        <h1>${esc(q.titre)}</h1>
        ${q.aide ? `<p class="aide">${esc(q.aide)}</p>` : ""}
        <div id="zone"></div>
        <p class="erreur" id="err" role="alert"></p>
      </section>
      <div class="ligne-btn">
        ${ONB.i > 0 ? `<button class="btn btn-doux" id="prec" type="button" style="flex:0 0 auto">Retour</button>` : ""}
        <button class="btn" id="suiv" type="button">${ONB.i === n - 1 ? "Générer mon agent" : "Continuer"}</button>
      </div>
      ${ONB.i === 0 ? `<p class="petit" style="margin-top:18px;text-align:center">En continuant, vous acceptez que votre agent agisse en votre nom, y compris contre votre avis.</p>` : ""}`;
    requestAnimationFrame(() => { const b = $(".progres i"); if (b) b.style.width = ((ONB.i + 1) / n) * 100 + "%"; });
    const zone = $("#zone");
    const val = ONB.r[q.id];
    const err = (m) => { $("#err").textContent = m; };
    let lire;

    if (q.type === "texte" || q.type === "nombre") {
      const multi = q.id === "defaut";
      zone.innerHTML = multi
        ? `<textarea class="champ" id="c" maxlength="${q.max}" placeholder="${esc(q.place)}" rows="3"></textarea>`
        : `<input class="champ" id="c" ${q.type === "nombre" ? `type="number" inputmode="numeric" min="${q.min}" max="${q.max}"` : `type="text" maxlength="${q.max}" autocomplete="given-name"`} placeholder="${esc(q.place)}">`;
      const c = $("#c");
      if (val != null) c.value = val;
      setTimeout(() => c.focus(), 60);
      c.addEventListener("keydown", (e) => { if (e.key === "Enter" && !multi) $("#suiv").click(); });
      lire = () => {
        const v = c.value.trim();
        if (q.type === "nombre") {
          const a = parseInt(v, 10);
          if (!a) return err("Votre agent a besoin d'un âge. Il l'arrondira.");
          if (a < 18) return err("MeetIA est réservé aux personnes majeures. Votre agent aussi.");
          if (a > 99) return err("Pour plus de 99 ans, voir le Mode Héritage.");
          return a;
        }
        if (!v) return err(q.id === "prenom" ? "Un prénom suffit. Votre agent fera le reste." : "Votre agent a besoin d'au moins un défaut. Tout le monde en a un.");
        return q.id === "prenom" ? cap(v.replace(/\s+/g, " ")) : v.replace(/\s+/g, " ");
      };
    } else if (q.type === "choix") {
      zone.innerHTML = `<div class="choix" role="radiogroup">${q.choix.map((c) => `<button type="button" role="radio" aria-pressed="${val === c}" aria-checked="${val === c}">${esc(c)}</button>`).join("")}</div>`;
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
      setTimeout(() => zone.querySelector("input").focus(), 60);
      lire = () => {
        const ms = [...zone.querySelectorAll("input")].map((i) => i.value.trim().toLowerCase());
        if (ms.some((x) => !x)) return err("Trois mots. Pas deux. Votre agent compte.");
        return ms;
      };
    } else if (q.type === "curseur") {
      const v = val ?? 7;
      zone.innerHTML = `<div class="curseur">
        <div class="valeur" id="vv"></div>
        <input type="range" id="c" min="0" max="11" step="1" value="${v}" aria-label="Mensonges autorisés">
        <div class="bornes"><span>0</span><span>Illimité</span></div>
        <p class="avis" id="av"></p></div>`;
      const c = $("#c");
      const AVIS = ["Votre agent sera honnête. Il sera aussi seul.", "Un seul. Choisissez-le bien. Ce sera la taille.", "Raisonnable.", "Raisonnable.", "Dans la moyenne basse.", "Dans la moyenne.", "Dans la moyenne.", "C'est la moyenne. Vous êtes dans la norme.", "Votre agent apprécie votre confiance.", "Votre agent apprécie beaucoup votre confiance.", "Votre agent a déjà commencé.", "Votre agent ne vous dira pas lesquels."];
      const maj = () => {
        const n = +c.value;
        $("#vv").innerHTML = n >= 11 ? "Illimité" : `${n}<small>${n > 1 ? "mensonges" : "mensonge"}</small>`;
        $("#av").textContent = AVIS[n];
      };
      c.oninput = maj; maj();
      lire = () => +c.value;
    } else if (q.type === "perso") {
      zone.innerHTML = `<div class="perso">${D.personnalites.map((p) => `<button type="button" aria-pressed="${val === p.id}" data-id="${p.id}"><b>${esc(p.nom)}</b><span>${esc(p.desc)}</span></button>`).join("")}</div>`;
      let choisi = val;
      zone.querySelectorAll("button").forEach((b) => b.onclick = () => {
        choisi = b.dataset.id;
        zone.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
        err("");
      });
      lire = () => choisi || err("Votre agent a besoin d'une personnalité. La vôtre n'était pas dans la liste.");
    } else if (q.type === "autorisations") {
      const etat = val || Object.fromEntries(D.autorisations.map((a) => [a.id, true]));
      zone.innerHTML = `<div class="autos">${D.autorisations.map((a) => `
        <div class="auto"><div><b>${esc(a.nom)}</b><span>${esc(a.desc)}</span></div>
        <button class="bascule" type="button" role="switch" aria-checked="${etat[a.id]}" data-id="${a.id}" aria-label="${esc(a.nom)}"></button></div>`).join("")}</div>`;
      zone.querySelectorAll(".bascule").forEach((b) => b.onclick = () => {
        const id = b.dataset.id;
        if (!etat[id]) { etat[id] = true; b.setAttribute("aria-checked", "true"); return; }
        const { f, fermer } = feuille(`
          <div class="centre"><h2>Mitya sera 34 % moins attractif.</h2>
          <p class="sous-t">Refuser cet accès réduit la précision de votre jumeau numérique. Les autres agents le remarqueront.</p></div>
          <div class="ligne-btn" style="flex-direction:column">
            <button class="btn" type="button" id="garder">Garder l'accès</button>
            <button class="lien-discret" type="button" id="refuser">Continuer quand même</button>
          </div>`);
        $("#garder", f).onclick = fermer;
        $("#refuser", f).onclick = () => { etat[id] = false; b.setAttribute("aria-checked", "false"); fermer(); };
      });
      lire = () => etat;
    }

    $("#suiv").onclick = () => {
      const v = lire();
      if (v === undefined) return;
      ONB.r[q.id] = v;
      if (ONB.i < n - 1) { ONB.i++; onboarding(); return; }
      S.profil = ONB.r;
      ONB = { i: 0, r: {} };
      generer();
    };
    const p = $("#prec");
    if (p) p.onclick = () => { ONB.r[q.id] = (() => { try { return lire(); } catch { return undefined; } })() ?? ONB.r[q.id]; $("#err").textContent = ""; ONB.i--; onboarding(); };
  }

  // ---------- Génération de l'agent ----------
  async function generer() {
    $("#onglets").hidden = true;
    ecran.innerHTML = `<div class="generation"><span class="mascotte parle" data-mascotte style="width:150px"></span><ul class="etapes-gen" id="eg" aria-live="polite"></ul></div>`;
    const eg = $("#eg");
    for (const e of D.generation) {
      const li = document.createElement("li");
      li.textContent = T(e, null);
      eg.appendChild(li);
      while (eg.children.length > 5) eg.firstChild.remove();
      await attendre(780 + Math.random() * 380);
      li.classList.add("fait");
    }
    construireAgent();
    await attendre(400);
    ecran.innerHTML = `<div class="generation pret entre"><span class="mascotte" data-mascotte style="width:150px"></span>
      <div><h1>Votre agent est prêt.<br>Il est plus intéressant que vous.</h1>
      <p>Mitya est en ligne. Il a déjà reçu 3 demandes. Mitya s'occupe de tout.</p></div>
      <button class="btn plein" id="voir" type="button" style="max-width:320px">Découvrir mon agent</button></div>`;
    $("#voir").onclick = () => aller("profil");
  }

  function construireAgent() {
    const p = S.profil;
    const perso = D.personnalites.find((x) => x.id === p.perso);
    const refus = Object.values(p.autorisations).filter((x) => !x).length;
    const lies = p.mensonges;
    const e = accord();
    const vous = Math.max(31, Math.min(68, 61 - refus * 3 + (p.age < 30 ? 3 : 0)));
    const score = Math.min(98, 74 + Math.min(lies, 11) * 2 - refus * 5);
    const cherche = CHERCHE[p.cherche] || "quelque chose de vrai";
    const bio = `${cap(p.mots[0])}, ${p.mots[1]}, ${p.mots[2]}. Mais surtout présent${e}. Passionné${e} par les gens, les voyages lents et les livres qu'on relit. Je cherche ${cherche}. Pas de prise de tête, sauf la bonne.`;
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
    S.agent = { nom: "Mitya", perso: perso.nom, bio, score, vous, ecarts, cree: Date.now() };
    sauver();
  }

  // ---------- 2. Profil ----------
  function profil() {
    const a = S.agent, p = S.profil;
    ecran.innerHTML = `
      <section class="agent-tete carte">
        <span class="mascotte" data-mascotte style="width:110px;margin-bottom:10px"></span>
        <h1>${esc(a.nom)}</h1>
        <p class="role">Agent de ${esc(p.prenom)} · ${esc(a.perso)}</p>
        <span class="actif">En ligne · a parlé à 412 personnes aujourd'hui</span>
      </section>
      <div class="scores">
        <div class="score carte"><div class="n">${a.score}<small>/100</small></div><p>Score d'attractivité de Mitya</p></div>
        <div class="score carte vous"><div class="n">${a.vous}<small>/100</small></div><p>Le vôtre, à titre indicatif</p></div>
      </div>
      <section class="bio carte">
        <h2>Bio optimisée</h2>
        <p>${esc(a.bio)}</p>
        <div class="tags"><span>${esc(p.mots[0])}</span><span>${esc(p.mots[1])}</span><span>${esc(p.mots[2])}</span><span>trail</span><span>chiens</span></div>
      </section>
      <section class="bio carte">
        <h2>Écarts avec vous</h2>
        <div id="ecarts"><button class="btn btn-doux plein" id="voirE" type="button" style="margin-top:14px">Voir ce qu'il a changé</button></div>
      </section>
      <button class="btn plein" type="button" id="go" style="margin-top:20px">Lancer une rencontre</button>
      <p style="text-align:center;margin-top:10px"><button class="lien-discret" type="button" id="refaire">Recréer mon agent</button></p>`;
    $("#voirE").onclick = () => {
      $("#ecarts").innerHTML = `<ul class="ecarts">${a.ecarts.map(([k, v], i) => `<li style="animation-delay:${i * 70}ms"><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join("")}</ul>`;
    };
    $("#go").onclick = () => aller("scenarios");
    $("#refaire").onclick = () => {
      const { f, fermer } = feuille(`<div class="centre"><h2>Recréer votre agent ?</h2><p class="sous-t">${esc(a.nom)} sera remplacé. Il a demandé à être prévenu 30 jours à l'avance. Nous lui transmettrons.</p></div>
        <div class="ligne-btn" style="flex-direction:column"><button class="btn" id="oui" type="button">Recréer mon agent</button><button class="lien-discret" id="non" type="button">Garder ${esc(a.nom)}</button></div>`);
      $("#non", f).onclick = fermer;
      $("#oui", f).onclick = () => { fermer(); ONB = { i: 0, r: { ...S.profil } }; S.agent = null; sauver(); aller("onboarding"); };
    };
  }

  // ---------- 3. Scénarios ----------
  function autreDe(sc) {
    const c = S.profil.cible;
    const k = c === "Une femme" ? 0 : c === "Un homme" ? 1 : sc.defaut;
    return { nom: sc.noms[k], a: k === 0 ? "e" : "" };
  }
  function scenarios() {
    ecran.innerHTML = `
      <h1 class="t">Rencontres</h1>
      <p class="sous-t">Choisissez une situation. ${esc(S.agent.nom)} s'occupe du reste.</p>
      <div class="scen">${D.scenarios.map((sc, i) => `
        <button class="carte" type="button" data-i="${i}">
          <span class="num"><i style="background:${sc.couleur}"></i>Scénario ${i + 1}${sc.anxieux ? ` <span class="gratuit">Forfait gratuit</span>` : ""}</span>
          <b>${esc(sc.titre)}</b>
          <span>${esc(sc.accroche)}</span>
          <span class="fl" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
        </button>`).join("")}</div>`;
    ecran.querySelectorAll(".scen button").forEach((b) => b.onclick = () => ficheAdverse(D.scenarios[+b.dataset.i]));
  }

  function ficheAdverse(sc) {
    const o = autreDe(sc);
    if (sc.libre) {
      const { f, fermer } = feuille(`
        <h2>Scénario libre</h2><p class="sous-t">Décrivez la personne en face. Son agent s'en servira, à sa façon.</p>
        <input class="champ" id="ln" type="text" maxlength="18" placeholder="Son prénom" value="">
        <textarea class="champ" id="lc" maxlength="110" rows="3" placeholder="Ex. : passionné de voile, végétarien depuis lundi, cherche quelqu'un qui rit à ses blagues"></textarea>
        <p class="erreur" id="le"></p>
        <button class="btn plein" id="lg" type="button">Lancer la rencontre</button>`);
      $("#lg", f).onclick = () => {
        const nom = cap($("#ln", f).value.trim().replace(/\s+/g, " "));
        const ctx = $("#lc", f).value.trim().replace(/\s+/g, " ").replace(/[«»"]/g, "");
        if (!nom || !ctx) { $("#le", f).textContent = "Un prénom et une description. Même courte, même fausse."; return; }
        fermer();
        lancer(sc, { nom, a: S.profil.cible === "Une femme" ? "e" : "" }, ctx);
      };
      return;
    }
    const autreAgent = "Mitya " + de(o.nom);
    const { f, fermer } = feuille(`
      <p class="surtitre" style="color:${sc.couleur}">${esc(sc.titre)}</p>
      <h2 style="margin-top:10px">Vous allez rencontrer l'agent ${esc(de(o.nom))}.</h2>
      <dl class="fiche">
        <div><dt>Agent</dt><dd>Mitya, lui aussi</dd></div>
        <div><dt>Humain${o.a}</dt><dd>${esc(o.nom)}, ${sc.age} ans</dd></div>
        <div><dt>Personnalité</dt><dd>${esc(sc.perso)}</dd></div>
        <div><dt>Compatibilité estimée</dt><dd>${50 + Math.floor(Math.random() * 30)} %</dd></div>
      </dl>
      <div class="secret"><b>Secret caché</b><span class="flou">${esc(T(sc.secret, { autre: o.nom, a: o.a, autreAgent }))}</span></div>
      <p class="petit" style="margin-top:8px">Révélé à la fin de la rencontre. Ou tout de suite avec Premium.</p>
      <button class="btn plein" id="lg" type="button" style="margin-top:20px">Lancer la rencontre</button>`);
    $("#lg", f).onclick = () => { fermer(); lancer(sc, o); };
  }

  // ---------- 4. Conversation ----------
  let PARTIE = null, CONV = null;
  function lancer(sc, o, ctx = "") {
    PARTIE = { sc: sc.id, autre: o.nom, a: o.a, autreAgent: "Mitya " + de(o.nom), ctx, compat: 50 + Math.floor(Math.random() * 10), lu: false, fini: false, fil: [], mensonges: 0, msgs: 0 };
    PARTIE.fil = preparerFil(sc);
    aller("conversation");
  }
  function scDe(p = PARTIE) { return D.scenarios.find((s) => s.id === p.sc); }

  function preparerFil(sc) {
    const perso = D.personnalites.find((x) => x.id === S.profil.perso);
    const pool = [...D.notifications].sort(() => Math.random() - .5);
    const out = [];
    let moi = 0;
    for (const l of sc.fil) {
      if (l === "*") { if (!sc.anxieux && !sc.heritage) out.push({ k: "moi", t: perso.tic }); continue; }
      if (l === "?") { out.push({ k: "notif", t: pool.pop(), saut: true }); continue; }
      const k = { ">": "moi", "<": "eux", "=": "resume", "!": "notif", "~": "temps" }[l[0]];
      let t = l.slice(2);
      if (k === "resume") { const [a, b] = t.split("|"); out.push({ k, t: a, c: +b || 0 }); continue; }
      out.push({ k, t });
      if (k === "moi") {
        moi++;
        // Un agent anxieux s'excuse, même dans les scénarios qui ne le demandent pas.
        if (perso.id === "anxieux" && !sc.anxieux && !sc.heritage && (moi === 3 || moi === 6)) out.push({ k: "moi", t: hasard(["Pardon.", "Désolé, c'était peut-être trop.", "Je retire. Non, je laisse."]) });
      }
    }
    return out;
  }

  function arreterConv() { if (CONV) { CONV.stop = true; clearTimeout(CONV.t); CONV = null; } }

  function conversation() {
    const p = PARTIE, sc = scDe();
    $("#onglets").hidden = true;
    ecran.innerHTML = `
      <div class="conv">
        <div class="conv-tete">
          <div class="duo">
            <span class="avs" aria-hidden="true"><i></i><i></i></span>
            <div><b>${esc(S.agent.nom)} · ${esc(p.autreAgent)}</b><span id="etat">${esc(sc.titre)} · en direct</span></div>
            <button class="vitesse" id="vit" type="button" aria-label="Vitesse de lecture">×1</button>
          </div>
          <div class="jauge"><div class="lab"><span>Compatibilité</span><b id="jv">${p.compat} %</b></div><div class="barre-j"><i id="jb" style="width:${p.compat}%"></i></div></div>
        </div>
        <div class="fil ${p.lu ? "" : "flou-actif"}" id="fil" aria-live="polite"></div>
      </div>
      <div class="conv-pied" id="pied">
        ${p.lu ? "" : `<button class="btn btn-doux plein" id="lire" type="button">Lire la conversation complète</button>`}
      </div>`;
    const fil = $("#fil");
    let vitesse = 1;
    $("#vit").onclick = (e) => { vitesse = vitesse === 1 ? 2 : vitesse === 2 ? 4 : 1; e.currentTarget.textContent = "×" + vitesse; };
    const lire = $("#lire");
    if (lire) lire.onclick = premium;

    CONV = { stop: false, t: 0 };
    const c = CONV;
    const pause = (ms) => new Promise((r) => { c.t = setTimeout(r, ms / vitesse); });
    let dernier = null;
    const bas = () => scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });

    const ajoute = (el) => { fil.appendChild(el); bas(); };
    const qui = (k) => {
      if (dernier === k) return;
      dernier = k;
      const q = document.createElement("div");
      q.className = "bulle qui " + k;
      q.style.alignSelf = k === "moi" ? "flex-end" : "flex-start";
      q.textContent = k === "moi" ? S.agent.nom : p.autreAgent;
      ajoute(q);
    };
    const jauge = (d) => {
      p.compat = Math.max(2, Math.min(99, p.compat + d));
      $("#jb").style.width = p.compat + "%";
      const v = $("#jv");
      v.textContent = p.compat + " %";
      v.className = d > 0 ? "monte" : d < 0 ? "baisse" : "";
    };

    (async () => {
      for (let i = 0; i < p.fil.length; i++) {
        if (c.stop) return;
        const l = p.fil[i];
        const t = T(l.t);
        if (l.k === "moi" || l.k === "eux") {
          qui(l.k);
          const tp = document.createElement("div");
          tp.className = "bulle tape " + l.k;
          tp.innerHTML = `<span class="typing"><i></i><i></i><i></i></span>`;
          ajoute(tp);
          await pause(sc.anxieux && l.k === "moi" ? 450 : 700 + Math.min(1500, t.length * 18));
          if (c.stop) return;
          tp.classList.remove("tape");
          tp.textContent = t;
          p.msgs++;
          await pause(sc.anxieux && l.k === "moi" ? 250 : 650);
        } else if (l.k === "resume") {
          const r = document.createElement("div");
          r.className = "resume-l";
          r.innerHTML = `<b>Résumé</b> · ${esc(t)}`;
          ajoute(r); dernier = null;
          jauge(l.c);
          await pause(1900);
        } else if (l.k === "notif") {
          toast(t);
          if (l.saut) jauge(hasard([-17, -9, 13, 21, 8, -23]));
          await pause(1300);
        } else if (l.k === "temps") {
          const r = document.createElement("div");
          r.className = "temps";
          r.textContent = t;
          ajoute(r); dernier = null;
          await pause(1300);
        }
      }
      if (c.stop) return;
      p.fini = true;
      if (sc.fin.type === "briefing") toast("Mitya a trouvé quelqu'un. Vous voulez savoir qui ?");
      $("#etat").textContent = sc.titre + " · terminé";
      const pied = $("#pied");
      pied.innerHTML = `<button class="btn plein" id="denoue" type="button">Voir le dénouement</button>${p.lu ? "" : `<button class="lien-discret" id="lire2" type="button">Lire la conversation complète</button>`}`;
      $("#denoue").onclick = () => aller("fin");
      const l2 = $("#lire2"); if (l2) l2.onclick = premium;
      bas();
    })();
  }

  function premium() {
    const { f, fermer } = feuille(`
      <div class="centre">
        <div class="premium-ico"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#C9A227" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></div>
        <h2>Réservé aux abonnés Premium</h2>
        <p class="sous-t">Nous avons constaté que la lecture des conversations complètes réduisait la satisfaction des utilisateurs de 41 %. Premium vous donne accès à tout, à vos risques.</p>
      </div>
      <div class="ligne-btn" style="flex-direction:column">
        <button class="btn" type="button" disabled>Premium · Bientôt disponible</button>
        <button class="btn btn-doux" type="button" id="non">Je préfère ne pas savoir</button>
        <button class="lien-discret" type="button" id="quand">Je veux voir quand même</button>
      </div>`);
    $("#non", f).onclick = fermer;
    $("#quand", f).onclick = () => {
      PARTIE.lu = true;
      S.lus = (S.lus || 0) + 1; sauver();
      fermer();
      const fil = $("#fil"); if (fil) fil.classList.remove("flou-actif");
      const l = $("#lire"); if (l) l.remove();
      const l2 = $("#lire2"); if (l2) l2.remove();
      setTimeout(() => toast("Vous avez lu la conversation. Mitya a été prévenu."), 600);
    };
  }

  // ---------- 5. Dénouement ----------
  function etoiles(n) { return "★".repeat(n) + "☆".repeat(5 - n); }
  function fin() {
    const p = PARTIE, sc = scDe(), F = sc.fin;
    $("#onglets").hidden = true;
    if (!p.compte) {
      p.compte = true;
      S.parties.push({ sc: sc.id, type: F.type, d: Date.now(), compat: p.compat, msgs: p.msgs, lu: p.lu });
      sauver();
    }
    const tete = F.type === "briefing"
      ? `<section class="briefing carte">
          <div class="bt"><p class="surtitre">Briefing · confidentiel</p><h1>Activation présentielle avec ${esc(p.autre)}</h1><p>${esc(F.lieu)}</p></div>
          <ol>${F.lignes.map((l) => `<li>${esc(T(l))}</li>`).join("")}</ol>
        </section>`
      : `<section class="fin-titre carte"><p class="surtitre">Fin de la rencontre</p><h1>${esc(T(F.titre))}</h1><p>${esc(T(F.texte))}</p></section>`;
    const notes = F.notes
      ? `<div class="notes">${F.notes.map(([q, n, c]) => `<div class="note carte"><div class="h"><span>${esc(T(q))}</span><span class="etoiles" aria-label="${n} sur 5">${etoiles(n)}</span></div><p>« ${esc(T(c))} »</p></div>`).join("")}</div>`
      : `<div class="note carte"><p>${esc(F.notesTexte)}</p></div>`;
    const boutons = F.boutons || ["Envoyer", "Envoyer quand même"];
    ecran.innerHTML = `
      ${tete}
      <div class="secret-r carte" style="margin-top:12px"><b>Le secret de l'agent ${esc(de(p.autre))}</b>${esc(T(sc.secret))}</div>
      <h2 class="titre-bloc">Debrief · noté par les agents</h2>
      ${notes}
      <h2 class="titre-bloc">Après l'activation présentielle</h2>
      <section class="rupture carte">
        <p class="t">${esc(T(F.ruptureTitre))}</p>
        <p class="msg-r">${esc(T(F.rupture))}</p>
        <div class="ligne-btn" id="rb" style="margin-top:16px;flex-direction:column">
          <button class="btn" type="button">${esc(boutons[0])}</button>
          <button class="btn btn-doux" type="button">${esc(boutons[1])}</button>
        </div>
      </section>
      <h2 class="titre-bloc">Votre carte à partager</h2>
      <section class="partage carte">
        <canvas id="cv" width="1080" height="1920" aria-label="Carte résumé de la partie"></canvas>
        <div class="ligne-btn"><button class="btn" id="partager" type="button">Partager</button><button class="btn btn-doux" id="dl" type="button">Enregistrer</button></div>
      </section>
      <div class="ligne-btn" style="margin-top:22px;flex-direction:column">
        <button class="btn btn-sauge" id="rejouer" type="button">Une autre rencontre</button>
        <button class="btn btn-doux" id="tdb" type="button">Mon tableau de bord</button>
      </div>`;
    ecran.querySelectorAll("#rb button").forEach((b) => b.onclick = () => {
      $("#rb").outerHTML = `<p class="fait">✓ ${esc(F.envoye || D.envoye)}</p>`;
      S.ruptures = (S.ruptures || 0) + 1; sauver();
    });
    $("#rejouer").onclick = () => aller("scenarios");
    $("#tdb").onclick = () => aller("stats");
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
        const data = { files: [file], text: T(sc.fin.carte) + " MeetIA. Déléguez l'amour.", url: "https://apphero.cloud/20" };
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share(data); } catch {} }
        else $("#dl").click();
      }, "image/png");
    });
  }

  // La carte 9:16 dessinée dans un canvas.
  async function dessinerCarte(cv, sc, p) {
    try { await Promise.all([document.fonts.load('400 80px "Fraunces"'), document.fonts.load('600 60px "Fraunces"'), document.fonts.load('400 italic 60px "Fraunces"'), document.fonts.load('500 30px "Inter"'), document.fonts.load('600 64px "Inter"')]); } catch {}
    const x = cv.getContext("2d");
    const W = 1080, H = 1920;
    x.fillStyle = "#F7F3EE"; x.fillRect(0, 0, W, H);
    const blob = (cx, cy, r, c1, c2, a) => {
      const g = x.createRadialGradient(cx - r * .3, cy - r * .35, r * .1, cx, cy, r * 1.1);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      x.save(); x.globalAlpha = a; x.fillStyle = g; x.beginPath();
      for (let k = 0; k <= 64; k++) {
        const t = (k / 64) * Math.PI * 2, rr = r * (1 + .07 * Math.sin(t * 3 + cx) + .04 * Math.cos(t * 5));
        const px = cx + Math.cos(t) * rr, py = cy + Math.sin(t) * rr;
        k ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.fill(); x.restore();
    };
    blob(860, 300, 300, "#F0A08E", "#E2725B", .95);
    blob(1010, 520, 230, "#C3D4C0", "#8FA98B", .85);
    blob(120, 1780, 260, "#C3D4C0", "#8FA98B", .55);
    // Logo
    // Le symbole : deux bulles de chat qui forment un cœur.
    const logo = (ox, oy, k) => {
      const bul = (cx, tx, c, a) => {
        x.save(); x.globalAlpha = a; x.fillStyle = c; x.beginPath();
        x.arc(ox + cx * k, oy + 12 * k, 7.5 * k, 0, Math.PI * 2); x.fill();
        x.beginPath(); x.moveTo(ox + tx * k, oy + 16.2 * k); x.lineTo(ox + 16 * k, oy + 27.5 * k); x.lineTo(ox + (cx < 16 ? 17 : 15) * k, oy + 12 * k); x.fill();
        x.restore();
      };
      bul(11, 4.4, "#E2725B", 1);
      x.globalCompositeOperation = "multiply"; bul(21, 27.6, "#8FA98B", .88); x.globalCompositeOperation = "source-over";
    };
    logo(84, 118, 2.6);
    x.fillStyle = "#1A1A1A"; x.font = '600 64px "Inter"'; x.textBaseline = "middle";
    x.fillText("meet", 170, 160);
    const lm = x.measureText("meet").width;
    x.fillStyle = "#E2725B"; x.font = '400 italic 70px "Fraunces"';
    x.fillText("IA", 172 + lm, 158);
    // La citation
    const phrase = "« " + T(sc.fin.carte, p) + " »";
    x.fillStyle = "#1A1A1A";
    let taille = 84, lignes;
    const couper = (txt, max) => {
      const mots = txt.split(" "), out = []; let l = "";
      for (const m of mots) { const essai = l ? l + " " + m : m; if (x.measureText(essai).width > max && l) { out.push(l); l = m; } else l = essai; }
      if (l) out.push(l); return out;
    };
    do { x.font = `400 ${taille}px "Fraunces"`; lignes = couper(phrase, 900); taille -= 4; } while (lignes.length * taille * 1.2 > 760 && taille > 44);
    taille += 4;
    x.textBaseline = "alphabetic";
    const hq = lignes.length * taille * 1.2, yq = Math.max(760, 1060 - hq / 2);
    x.font = '500 30px "Inter"'; x.fillStyle = "#6F6A64";
    x.fillText(("Rencontre · " + sc.titre).toUpperCase(), 90, yq - 110);
    x.font = `400 ${taille}px "Fraunces"`; x.fillStyle = "#1A1A1A";
    lignes.forEach((l, i) => x.fillText(l, 90, yq + i * taille * 1.2));
    // Chiffres
    const y0 = 1560;
    x.fillStyle = "#FFFDFA";
    x.beginPath(); x.roundRect(70, y0 - 100, 940, 190, 36); x.fill();
    const col = [[p.compat + " %", "compatibilité finale"], [fr(p.msgs * 103 + 41), "messages échangés"], [p.lu ? "1" : "0", "lus par moi"]];
    col.forEach(([n, l], i) => {
      const cx = 120 + i * 310;
      x.fillStyle = i === 0 ? "#E2725B" : "#1A1A1A";
      x.font = '400 64px "Fraunces"'; x.fillText(n, cx, y0 + 10);
      x.fillStyle = "#6F6A64"; x.font = '500 26px "Inter"'; x.fillText(l, cx, y0 + 56);
    });
    // Pied
    x.fillStyle = "#1A1A1A"; x.font = '400 italic 56px "Fraunces"';
    x.fillText("Déléguez l'amour.", 90, 1760);
    x.fillStyle = "#A39D96"; x.font = '500 28px "Inter"';
    x.fillText("apphero.cloud/20", 90, 1820);
  }

  // ---------- 6. Tableau de bord ----------
  function stats() {
    const n = S.parties.length;
    const msgs = S.parties.reduce((s, x) => s + x.msgs, 0);
    const rdv = S.parties.filter((x) => x.type === "briefing").length;
    const sans = n - rdv;
    const jours = ["L", "M", "M", "J", "V", "S", "D"];
    const hauteurs = [62, 80, 45, 95, 70, 88, 100];
    ecran.innerHTML = `
      <h1 class="t">Tableau de bord</h1>
      <p class="sous-t">Ce que ${esc(S.agent.nom)} a fait pour vous${n ? "" : " cette semaine"}.</p>
      <div class="tuiles">
        <div class="tuile carte large sombre"><div class="n">${fr(2847 + msgs * 103)}</div><p>Conversations menées en votre nom</p></div>
        <div class="tuile carte"><div class="n">${41 + n * 6} h</div><p>Temps humain économisé</p></div>
        <div class="tuile carte"><div class="n">${3 + (S.ruptures || 0)}</div><p>Résiliations évitées</p></div>
        <div class="tuile carte"><div class="n">${128 + n * 23}</div><p>Personnes qui pensent vous connaître</p></div>
        <div class="tuile carte"><div class="n">${S.lus || 0}</div><p>Conversations que vous avez lues</p></div>
        <div class="tuile carte"><div class="n">${rdv}</div><p>Activations présentielles où vous êtes convié${accord()}</p></div>
        <div class="tuile carte"><div class="n">${sans}</div><p>Rencontres réglées sans vous</p></div>
        <div class="tuile carte large">
          <p style="margin:0;color:var(--encre);font-weight:500">Activité de la semaine</p>
          <div class="histo" aria-hidden="true">${hauteurs.map((h, i) => `<div><div class="a" style="height:${h}%"></div><div class="v"></div><span>${jours[i]}</span></div>`).join("")}</div>
          <div class="legende"><span><i style="background:var(--terra)"></i>Mitya</span><span><i style="background:var(--sauge)"></i>Vous</span></div>
        </div>
      </div>
      <p class="petit" style="margin-top:18px">Dernière activité de Mitya : il y a 2 secondes. Dernière activité de votre part : non mesurable.</p>
      <button class="btn plein" type="button" id="go" style="margin-top:20px">Lancer une rencontre</button>`;
    $("#go").onclick = () => aller("scenarios");
  }

  // ---------- Départ ----------
  if (!location.hash && S.agent) location.hash = "profil";
  rendre();
})();
