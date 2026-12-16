// MeetIA : la séquence de swipe automatique. Mitya analyse 4 127 profils en 3,8 s, puis s'arrête net.
// Un seul canvas, une pile de cartes recyclées (10 portraits pré-dessinés à partir des photos de photos/, licence Pexels).
// Rafale.monter(el, { boucle, onFin }) -> { jouer(), stop(), son(bool) }
// Rafale.convergence(el, { titre, texte, cta, second, onCta, onSecond, avs })
(() => {
  "use strict";
  const PRENOMS = ["Lina", "Hugo", "Camille", "Noé", "Sarah", "Yanis", "Léa", "Tom", "Inès", "Malik", "Chloé", "Bastien"];
  const PALETTES = [["#FFB199", "#F9415D"], ["#A8C5FF", "#6E4BFF"], ["#FFD6A5", "#F26B4A"], ["#B5E8D5", "#0E9F6E"], ["#FBC4D4", "#C2416B"], ["#C9D3FF", "#3B6CFF"], ["#FFE29A", "#D4A017"], ["#D8C8FF", "#8A5CF6"], ["#FFC9B9", "#E0604A"], ["#BDE3F2", "#2C8BB8"]];
  // Photos : k pair = femme (f01…f14), k impair = homme (h01…h14), comme PRENOMS qui alterne.
  const BASE = new URL("photos/", (document.currentScript && document.currentScript.src) || location.href).href;
  const N_F = 25, N_H = 30;
  function photoURL(k) { k = Math.abs(k | 0); const h = k % 2; return BASE + (h ? "h" : "f") + String((Math.floor(k / 2) % (h ? N_H : N_F)) + 1).padStart(2, "0") + ".jpg"; }
  const IMGS = {};
  function img(k) {
    const u = photoURL(k);
    if (!IMGS[u]) { const i = new Image(); i.decoding = "async"; i.src = u; IMGS[u] = i; }
    return IMGS[u];
  }
  function charger(ks) {
    return Promise.all(ks.map((k) => { const i = img(k); return i.complete && i.naturalWidth ? null : new Promise((r) => { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); }); }));
  }
  const TEXTES = [
    "Mitya a refusé 212 personnes pour vous. Vous ne les connaîtrez jamais.",
    "Ce profil avait un chien. Écarté : vous n'aimez pas vraiment les chiens.",
    "Trois mensonges déjà autorisés. Quota du jour : illimité.",
    "L'agent d'en face était trop lent. Ignoré.",
    "Vous auriez peut-être aimé Léa. Mitya a tranché.",
    "Prospection affective en cours. Ne pas déranger l'agent.",
    "0,4 s : Mitya a lu une bio de 2 000 signes. Ce n'était pas nécessaire.",
    "Filtre secret appliqué : les humains trop intéressants pour vous.",
  ];
  const TOTAL = 4127, REFUS = 3912, LIKES = 214, DUREE = 3.8;
  const reduit = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ICO = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="#2A2A2E" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    c: '<svg viewBox="0 0 24 24" fill="#F9415D"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg>',
    i: '<svg viewBox="0 0 24 24" fill="#3B6CFF"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z"/></svg>',
    r: '<svg viewBox="0 0 24 24" fill="none" stroke="#C9891A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h11a5 5 0 0 1 0 10H9"/><path d="M8 5 4 9l4 4"/></svg>',
    sonOff: '<svg viewBox="0 0 24 24" fill="none" stroke="#121214" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
    sonOn: '<svg viewBox="0 0 24 24" fill="none" stroke="#121214" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  };

  // Un portrait abstrait : fond dégradé, silhouette floue, nom en bas sur un voile sombre.
  function portrait(w, h, k, avecTexte = true) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d");
    const [a, b] = PALETTES[k % PALETTES.length];
    const ph = img(k);
    if (ph.complete && ph.naturalWidth) {
      const r = Math.max(w / ph.naturalWidth, h / ph.naturalHeight), dw = ph.naturalWidth * r, dh = ph.naturalHeight * r;
      x.drawImage(ph, (w - dw) / 2, (h - dh) * .3, dw, dh);
    } else {
      const g = x.createLinearGradient(0, 0, w * .4, h);
      g.addColorStop(0, a); g.addColorStop(1, b);
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }
    // voile du bas
    const s = x.createLinearGradient(0, h * .5, 0, h);
    s.addColorStop(0, "rgba(18,18,20,0)"); s.addColorStop(1, "rgba(18,18,20,.72)");
    x.fillStyle = s; x.fillRect(0, h * .5, w, h * .5);
    if (avecTexte) {
      const f = w / 300;
      x.fillStyle = "#fff";
      x.font = `800 ${Math.round(26 * f)}px Jakarta, system-ui, sans-serif`;
      x.textBaseline = "alphabetic";
      const nom = PRENOMS[k % PRENOMS.length];
      x.fillText(nom, 18 * f, h - 44 * f);
      const lw = x.measureText(nom + " ").width;
      x.font = `600 ${Math.round(22 * f)}px Jakarta, system-ui, sans-serif`;
      x.fillText(String(24 + (k * 7) % 14), 18 * f + lw, h - 44 * f);
      x.font = `600 ${Math.round(12.5 * f)}px Jakarta, system-ui, sans-serif`;
      x.fillStyle = "rgba(255,255,255,.85)";
      x.fillText(`Agent certifié · à ${1 + (k * 3) % 9} km`, 18 * f, h - 20 * f);
    }
    return c;
  }
  // Une image de portrait pour le DOM (cartes, avatars), en data URL, mise en cache.
  const cacheURL = {};
  function portraitURL(k, w = 300, h = 400, texte = false) {
    if (!texte) return photoURL(k);
    const cle = [k, w, h, texte].join(":");
    return cacheURL[cle] || (cacheURL[cle] = portrait(w, h, k, texte).toDataURL("image/jpeg", .86));
  }

  function monter(el, opts = {}) {
    let base = 0;
    el.classList.add("rafale");
    el.innerHTML = `
      <canvas aria-hidden="true"></canvas>
      <div class="r-compteur" aria-live="off">Profils analysés : <b>0</b></div>
      <div class="r-gamepad" aria-hidden="true"><span>${ICO.r}</span><span class="g">${ICO.x}</span><span>${ICO.i}</span><span class="g">${ICO.c}</span></div>
      <p class="r-texte"></p>
      <div class="r-totaux" aria-live="polite"></div>
      <button class="r-son" type="button" aria-label="Activer le son" aria-pressed="false">${ICO.sonOff}</button>`;
    const cv = el.querySelector("canvas");
    const x = cv.getContext("2d");
    const cpt = el.querySelector(".r-compteur b");
    const txt = el.querySelector(".r-texte");
    const tot = el.querySelector(".r-totaux");
    const btnSon = el.querySelector(".r-son");
    let W = 0, H = 0, dpr = 1, cartes = [], raf = 0, t0 = 0, actif = false, fini = false, dernierTexte = -1, ordreTextes = [];
    let carte = { x: 0, y: 0, w: 0, h: 0 };

    function dimensionner() {
      const r = el.getBoundingClientRect();
      dpr = Math.min(2, devicePixelRatio || 1);
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const cw = W * .88, ch = Math.min(H * .66, cw * 4 / 3);
      carte = { x: (W - cw) / 2, y: H * .15, w: cw, h: ch };
      cartes = [];
      for (let k = 0; k < 12; k++) cartes.push(portrait(Math.round(cw * dpr), Math.round(ch * dpr), base + k));
    }

    // Son : de petits souffles de filtre, coupés par défaut.
    let ctx = null, bruit = null, sonOn = false, dernierSouffle = 0;
    function initSon() {
      if (ctx) return;
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        bruit = ctx.createBuffer(1, ctx.sampleRate * .25, ctx.sampleRate);
        const d = bruit.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      } catch { ctx = null; }
    }
    function souffle(force) {
      if (!sonOn || !ctx || document.hidden) return;
      const s = ctx.createBufferSource(); s.buffer = bruit;
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.2;
      const g = ctx.createGain();
      const n = ctx.currentTime;
      f.frequency.setValueAtTime(700 + force * 900, n); f.frequency.exponentialRampToValueAtTime(2600 + force * 1800, n + .09);
      g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.05 + .05 * (1 - force), n + .015); g.gain.exponentialRampToValueAtTime(.0008, n + .12);
      s.connect(f).connect(g).connect(ctx.destination);
      s.start(n); s.stop(n + .14);
    }
    function reglerSon(v) {
      sonOn = v;
      btnSon.setAttribute("aria-pressed", v);
      btnSon.setAttribute("aria-label", v ? "Couper le son" : "Activer le son");
      btnSon.innerHTML = v ? ICO.sonOn : ICO.sonOff;
      if (v) { initSon(); ctx && ctx.resume(); } else if (ctx) ctx.suspend();
    }
    btnSon.onclick = (e) => { e.stopPropagation(); reglerSon(!sonOn); };
    document.addEventListener("visibilitychange", () => { if (document.hidden && ctx) ctx.suspend(); else if (sonOn && ctx) ctx.resume(); });

    // Nombre de profils déjà passés à l'instant t (en secondes). Lent, puis exponentiel, puis le mur.
    function compte(t) {
      if (t < .6) return t / .2;
      if (t >= 3.6) return TOTAL;
      const u = (t - .6) / 3;
      return 3 + (TOTAL - 3) * Math.pow(u, 2.6);
    }
    const versDroite = (i) => i % 19 === 7 || i === 1;

    function dessinerCarte(img, dx, rot, alpha, echelle = 1) {
      const { x: cx, y: cy, w, h } = carte;
      x.save();
      x.globalAlpha = alpha;
      x.translate(cx + w / 2 + dx, cy + h * .9);
      x.rotate(rot);
      x.scale(echelle, echelle);
      x.translate(-w / 2, -h * .9);
      x.beginPath(); x.roundRect(0, 0, w, h, 16); x.clip();
      x.drawImage(img, 0, 0, w, h);
      x.restore();
    }
    function tampon(texte, couleur, gauche, a) {
      if (a <= 0) return;
      const { x: cx, y: cy, w } = carte;
      x.save();
      x.globalAlpha = Math.min(1, a);
      x.translate(gauche ? cx + 26 : cx + w - 26, cy + 46);
      x.rotate(gauche ? -.26 : .26);
      x.font = "italic 800 26px Jakarta, system-ui, sans-serif";
      x.textAlign = gauche ? "left" : "right";
      x.lineWidth = 3; x.strokeStyle = couleur;
      const tw = x.measureText(texte).width;
      x.strokeRect(gauche ? -10 : -tw - 10, -26, tw + 20, 40);
      x.fillStyle = couleur; x.fillText(texte, 0, 4);
      x.restore();
    }

    function image(t) {
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.fillStyle = "#FFF8F6"; x.fillRect(0, 0, W, H);
      const n = compte(t);
      const i = Math.floor(n), f = n - i;
      const vitesse = t < .6 ? 5 : (compte(t + .02) - n) / .02; // cartes par seconde
      const prochaine = cartes[(i + 1) % cartes.length], courante = cartes[i % cartes.length];
      const sens = versDroite(i) ? 1 : -1;
      // la carte de dessous
      dessinerCarte(prochaine, 0, 0, 1, .96 + .04 * Math.min(1, f * 1.4));
      if (vitesse > 60) {
        // traînées : on ne voit plus de visages
        const traines = Math.min(7, Math.floor(vitesse / 120) + 2);
        for (let k = 1; k <= traines; k++) {
          dessinerCarte(cartes[(i + k) % cartes.length], -k * carte.w * .16 * Math.min(1, vitesse / 900), -.05 * k, .16, 1);
        }
        x.save();
        x.globalAlpha = Math.min(.5, vitesse / 3000);
        x.fillStyle = "#FFF8F6";
        for (let k = 0; k < 14; k++) {
          const yy = carte.y + ((k * 53 + t * 900) % carte.h);
          x.fillRect(carte.x - 20, yy, carte.w + 40, 1.5);
        }
        x.restore();
        const tremble = Math.sin(t * 90) * Math.min(1.5, vitesse / 1500);
        dessinerCarte(courante, sens * f * carte.w * 1.2 + tremble, sens * f * .25, 1 - f * .4);
      } else {
        const e = f * f;
        dessinerCarte(courante, sens * e * carte.w * 1.25, sens * e * .26, 1);
        if (sens > 0) tampon("CONVERGER", "#0E9F6E", true, f * 3); else tampon("PASSER", "#F9415D", false, f * 3);
      }
      return n;
    }

    function boucle(now) {
      if (!actif) return;
      const t = (now - t0) / 1000;
      if (t < DUREE) {
        const n = image(Math.min(t, 3.6));
        cpt.textContent = Math.floor(n).toLocaleString("fr-FR");
        // souffles : un par carte au début, puis une rafale plafonnée
        const cadence = t < .6 ? .2 : Math.max(.035, .2 - t * .06);
        if (t < 3.6 && t - dernierSouffle > cadence) { dernierSouffle = t; souffle(Math.min(1, t / 3.6)); }
        if (t > 1.4 && t < 3.6) {
          const k = Math.floor((t - 1.4) / .44);
          if (k !== dernierTexte && k < ordreTextes.length) { dernierTexte = k; txt.textContent = ordreTextes[k]; }
        } else if (t >= 3.6) txt.textContent = "";
        raf = requestAnimationFrame(boucle);
      } else {
        finir();
      }
    }

    function afficherTotaux() {
      tot.innerHTML = `
        <p><b>${TOTAL.toLocaleString("fr-FR")}</b> profils analysés en <b style="min-width:0">3,8</b> s</p>
        <p><b>${REFUS.toLocaleString("fr-FR")}</b> refusés</p>
        <p><b>${LIKES}</b> likes délégués</p>
        <p><b>1</b> convergence</p>
        <p class="fin">Votre agent a terminé la partie pénible. Vous pouvez reprendre une activité normale.</p>`;
      tot.classList.add("on");
    }

    function finir() {
      actif = false; fini = true;
      cpt.textContent = TOTAL.toLocaleString("fr-FR");
      txt.textContent = "";
      afficherTotaux();
      opts.onFin && opts.onFin();
    }

    function jouer() {
      stop();
      base = 2 * Math.floor(Math.random() * 13);
      const go = () => demarrer();
      const polices = document.fonts && document.fonts.load ? [document.fonts.load('800 26px Jakarta'), document.fonts.load('600 12px Jakarta')] : [];
      Promise.all([...polices, charger(Array.from({ length: 12 }, (_, k) => base + k))]).then(go, go);
    }
    function demarrer() {
      dimensionner();
      tot.classList.remove("on"); tot.innerHTML = "";
      txt.textContent = "";
      fini = false; dernierTexte = -1; dernierSouffle = -1;
      ordreTextes = [...TEXTES].sort(() => Math.random() - .5).slice(0, 5);
      if (reduit()) {
        image(0);
        cpt.textContent = "0";
        setTimeout(() => { cpt.textContent = TOTAL.toLocaleString("fr-FR"); finir(); }, 500);
        return;
      }
      actif = true;
      t0 = performance.now();
      raf = requestAnimationFrame(boucle);
    }
    function stop() { actif = false; cancelAnimationFrame(raf); }

    addEventListener("resize", () => { if (!actif && !fini) return; dimensionner(); if (!actif) image(3.6); });
    return { jouer, stop, son: reglerSon, get fini() { return fini; } };
  }

  function convergence(el, o) {
    const d = document.createElement("div");
    d.className = "convergence";
    d.setAttribute("role", "dialog");
    d.setAttribute("aria-label", "C'est une convergence.");
    const [a, b] = o.avs || [0, 3];
    d.innerHTML = `
      <div class="duo-av"><span class="av" style="background-image:url(${portraitURL(a, 224, 264)})"></span><span class="av" style="background-image:url(${portraitURL(b, 224, 264)})"></span></div>
      <h2>${o.titre || "C'est une convergence."}</h2>
      <p></p>
      <div class="actions">${o.cta ? `<button class="btn" type="button" data-a="1"></button>` : ""}${o.second ? `<button class="lien-discret" type="button" data-a="2"></button>` : ""}</div>`;
    d.querySelector("p").textContent = o.texte || "";
    if (o.cta) d.querySelector('[data-a="1"]').textContent = o.cta;
    if (o.second) d.querySelector('[data-a="2"]').textContent = o.second;
    if (!reduit()) {
      const cols = ["#fff", "#FFE4E8", "#F8E7B0", "#D4A017"];
      for (let k = 0; k < 22; k++) {
        const p = document.createElement("i");
        p.className = "pt";
        p.style.left = Math.random() * 100 + "%";
        p.style.top = Math.random() * 30 + "%";
        p.style.background = cols[k % cols.length];
        p.style.animationDelay = (.25 + Math.random() * .7) + "s";
        d.appendChild(p);
      }
    }
    el.appendChild(d);
    const b1 = d.querySelector('[data-a="1"]'), b2 = d.querySelector('[data-a="2"]');
    if (b1) { b1.onclick = () => o.onCta && o.onCta(d); setTimeout(() => b1.focus(), 700); }
    if (b2) b2.onclick = () => o.onSecond && o.onSecond(d);
    return d;
  }

  window.Rafale = { monter, convergence, portrait, portraitURL, photoURL, charger, PRENOMS };
})();
