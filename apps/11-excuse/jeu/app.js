// Excuse du jour : fabrique un mot d'excuse absurde mais crédible, l'écrit au stylo, et le tamponne.
// Tout se passe dans le navigateur : pas de serveur, pas de compte.
(() => {
  "use strict";
  const URL_APP = "https://apphero.cloud/apps/11-excuse/";
  const E = window.EXCUSES;
  const $ = (id) => document.getElementById(id);
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const store = {
    get(k) { try { return localStorage.getItem("excuse:" + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem("excuse:" + k, v); } catch { /* navigation privée */ } },
  };

  // ---------- le hasard : graine du jour (même excuse pour tout le monde), puis vrai hasard
  function mulberry(a) {
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  const jourParis = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  // ---------- tu ou vous, selon pour qui est le mot
  const TUTOIE = [
    ["Vous n'allez pas me croire", "Tu ne vas pas me croire"], ["Je vous jure", "Je te jure"], ["Je vous explique", "Je t'explique"],
    ["Merci de votre compréhension", "Merci de ta compréhension"], ["Je vous raconterai", "Je te raconterai"],
    ["Vous pouvez commencer sans moi", "Tu peux commencer sans moi"], ["Bien à vous, et encore pardon", "Bisous, et encore pardon"],
    ["demandez au pigeon", "demande au pigeon"], ["Je ramène le café pour tout le monde", "Je t'offre le café"],
    ["Je reste plus tard ce soir, promis", "Le premier verre est pour moi, promis"], ["Je compense avec des croissants demain", "Je t'offre le dessert"],
  ];
  const POUR = {
    boulot: { carnet: "Mot d'excuse", formule: "Bonjour à tous,", titre: "Motif du retard" },
    ecole: { carnet: "Carnet de correspondance", formule: "Madame, Monsieur,", titre: "Motif du retard" },
    rdv: { carnet: "Petit mot", formule: "Coucou,", titre: "Pourquoi je suis en retard" },
  };
  let pour = POUR[store.get("pour")] ? store.get("pour") : "boulot";

  // ---------- fabrication d'une excuse
  const recents = [];
  function fabrique(r) {
    let cause;
    for (let i = 0; i < 8; i++) { cause = pick(r, E.causes); if (!recents.includes(cause)) break; }
    recents.push(cause); if (recents.length > 12) recents.shift();
    const ouv = pick(r, E.ouvertures);
    const comp = r() < 0.7 ? pick(r, E.complications) : "";
    const fin = pick(r, E.fins);
    return {
      ouv, cause, comp, fin,
      minutes: [7, 8, 10, 12, 13, 15, 17, 18, 20, 22, 25, 27, 30, 35, 40, 45][Math.floor(r() * 16)],
      credible: 61 + Math.floor(r() * 37),
      remarque: pick(r, E.remarques),
      angle: -(5 + r() * 9),
      sign: Math.floor(r() * 1e9),
    };
  }
  function phrase(x, sansFin) {
    let s = `${x.ouv} ${x.cause}.`;
    if (x.comp) s += " " + x.comp;
    if (!sansFin) s += " " + x.fin;
    if (pour === "rdv") for (const [a, b] of TUTOIE) s = s.split(a).join(b);
    return s;
  }

  // ---------- une signature gribouillée, différente à chaque mot
  function signature(seed) {
    const r = mulberry(seed);
    let x = 6, y = 34, d = `M${x} ${y}`;
    const n = 5 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) {
      const nx = x + 12 + r() * 14, ny = 14 + r() * 26;
      d += ` C${(x + 4).toFixed(1)} ${(y - 26 * r()).toFixed(1)} ${(nx - 8).toFixed(1)} ${(ny - 18).toFixed(1)} ${nx.toFixed(1)} ${ny.toFixed(1)}`;
      x = nx; y = ny;
    }
    d += ` C${x + 10} ${y + 14} ${x - 40} ${44} 4 ${40 + r() * 6}`; // le trait qui souligne
    return d;
  }

  // ---------- le son : un petit grattement de stylo, et le « tchac » du tampon
  let ctx = null, sonOn = store.get("son") !== "0", geste = false;
  const touche = () => { geste = true; };
  addEventListener("pointerdown", touche, { capture: true, once: true }); addEventListener("keydown", touche, { capture: true, once: true });
  function audio() { if (!geste) return null; if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (ctx.state === "suspended") ctx.resume(); return ctx; }
  function bruit(dur, freq, q, vol, quand = 0) {
    const a = audio(); if (!a || !sonOn) return;
    const t = a.currentTime + quand, len = Math.ceil(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(a.destination); src.start(t); src.stop(t + dur + 0.02);
  }
  function grattement() { bruit(0.05 + Math.random() * 0.04, 2600 + Math.random() * 1800, 1.2, 0.05); }
  function tchac() {
    const a = audio(); if (!a || !sonOn) return;
    const t = a.currentTime;
    const o = a.createOscillator(), g = a.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.25);
    bruit(0.09, 900, 0.7, 0.35);
    bruit(0.05, 3200, 0.9, 0.12, 0.01);
  }
  const btnSon = $("son");
  function peintSon() { btnSon.setAttribute("aria-pressed", String(sonOn)); btnSon.setAttribute("aria-label", sonOn ? "Couper le son" : "Remettre le son"); }
  btnSon.addEventListener("click", () => { sonOn = !sonOn; store.set("son", sonOn ? "1" : "0"); peintSon(); if (sonOn) grattement(); });
  peintSon();

  // ---------- affichage
  const elTexte = $("texte"), elLu = $("lu"), tampon = $("tampon"), remarque = $("remarque"), feuille = $("feuille");
  const sig = $("signature"), sigPath = sig.querySelector("path");
  const dateLongue = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" }).format(new Date());
  const dateCourte = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());
  $("date").textContent = "Le " + dateLongue;
  $("tampon-date").textContent = dateCourte;
  const total = E.ouvertures.length * E.causes.length * (E.complications.length + 1) * E.fins.length;
  $("combien").textContent = `Plus de ${(Math.floor(total / 1000) * 1000).toLocaleString("fr-FR")} excuses possibles.`;

  let actuelle = null, numero = 0, timers = [], enCours = false;
  const vider = () => { timers.forEach(clearTimeout); timers = []; enCours = false; };
  const plus = (ms, f) => timers.push(setTimeout(f, ms));

  function peintPour() {
    const p = POUR[pour];
    $("carnet").textContent = p.carnet; $("formule").textContent = p.formule; $("titre-mot").textContent = p.titre;
    document.querySelectorAll("[data-pour]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.pour === pour)));
  }

  function montre(x, anime) {
    vider();
    actuelle = x;
    const texte = phrase(x);
    tampon.classList.remove("on", "vite"); remarque.classList.remove("on"); sig.classList.remove("on");
    tampon.style.setProperty("--r", x.angle.toFixed(1) + "deg");
    $("minutes").textContent = "";
    sigPath.setAttribute("d", signature(x.sign));
    remarque.textContent = `Crédible à ${x.credible} %. ${x.remarque}`;
    elLu.textContent = texte;

    const mots = texte.split(" ");
    elTexte.classList.toggle("tout", !anime || calme);
    elTexte.innerHTML = "";
    const frag = document.createDocumentFragment();
    const pas = Math.max(38, Math.min(70, 2300 / mots.length));
    mots.forEach((m, i) => {
      const s = document.createElement("span"); s.className = "m"; s.textContent = m;
      s.style.animationDelay = (i * pas) + "ms";
      frag.append(s, " ");
    });
    elTexte.append(frag);

    if (!anime || calme) {
      $("minutes").textContent = x.minutes + " min";
      sig.classList.add("on"); tampon.classList.add("vite"); remarque.classList.add("on");
      return;
    }
    for (let i = 0; i < mots.length; i += 2) plus(i * pas, grattement);
    const fin = mots.length * pas + 150;
    plus(fin, () => { $("minutes").textContent = x.minutes + " min"; grattement(); });
    plus(fin + 200, () => { sig.classList.add("on"); for (let i = 0; i < 5; i++) plus(i * 120, grattement); });
    plus(fin + 950, () => { tampon.classList.add("on"); plus(200, () => { tchac(); feuille.classList.remove("boum"); void feuille.offsetWidth; feuille.classList.add("boum"); if (geste && navigator.vibrate) navigator.vibrate(18); }); });
    enCours = true;
    plus(fin + 1500, () => { remarque.classList.add("on"); enCours = false; });
  }
  // Un toucher sur la feuille finit d'écrire tout de suite.
  feuille.addEventListener("click", () => { if (actuelle && enCours && !tampon.classList.contains("on")) montre(actuelle, false); });

  function duJour() {
    numero = 0; recents.length = 0;
    montre(fabrique(mulberry(hash("excuse-du-jour:" + jourParis))), true);
    $("sous-titre").textContent = "L'excuse du jour, la même pour tout le monde.";
    $("retour").hidden = true;
  }
  function autre() {
    numero++;
    montre(fabrique(Math.random), true);
    $("sous-titre").textContent = `Excuse de rechange n° ${numero}.`;
    $("retour").hidden = false;
    const b = $("autre"); b.classList.remove("tourne"); void b.offsetWidth; b.classList.add("tourne");
  }

  $("autre").addEventListener("click", () => { audio(); autre(); });
  $("retour").addEventListener("click", duJour);
  document.querySelectorAll("[data-pour]").forEach((b) => b.addEventListener("click", () => {
    if (pour === b.dataset.pour) return;
    pour = b.dataset.pour; store.set("pour", pour); peintPour();
    if (actuelle) montre(actuelle, false);
  }));
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && !e.repeat && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); audio(); autre(); }
  });

  // ---------- copier et partager
  let tt = 0;
  function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => el.classList.remove("on"), 2000); }
  $("copier").addEventListener("click", async () => {
    if (!actuelle) return;
    const t = `${POUR[pour].formule} ${phrase(actuelle)}`;
    try { await navigator.clipboard.writeText(t); toast("Copiée. Plus qu'à l'envoyer."); }
    catch {
      const ta = document.createElement("textarea"); ta.value = t; document.body.append(ta); ta.select();
      try { document.execCommand("copy"); toast("Copiée. Plus qu'à l'envoyer."); } catch { toast("Impossible de copier ici."); }
      ta.remove();
    }
  });
  $("partager").addEventListener("click", () => {
    if (!actuelle) return;
    // 280 signes sur X, le lien en compte 23 : on raccourcit l'excuse si besoin.
    const tete = numero === 0 ? "Mon excuse du jour, tamponnée VALIDÉ :" : "Mon excuse pour le retard, tamponnée VALIDÉ :";
    let ex = phrase(actuelle);
    if (tete.length + ex.length + 30 > 280) ex = phrase(actuelle, true);
    if (tete.length + ex.length + 30 > 280) ex = `${actuelle.ouv} ${actuelle.cause}.`;
    const txt = `${tete}\n« ${ex} »`;
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(txt)}&url=${encodeURIComponent(URL_APP)}`, "_blank", "noopener");
  });

  peintPour();
  // Attendre la police manuscrite pour que la première excuse s'écrive proprement.
  const go = () => duJour();
  if (document.fonts && document.fonts.load) Promise.race([document.fonts.load('500 26px "Caveat"'), new Promise((r) => setTimeout(r, 900))]).then(go);
  else go();
})();
