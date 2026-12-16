// La mascotte de MeetIA : une bulle de chat aux deux yeux qui clignent et suivent le pointeur.
// Usage : <span class="mascotte" data-mascotte></span> ; window.Mascotte.monter() remplit tous les emplacements.
(() => {
  const SVG = `<svg viewBox="0 0 120 110" aria-hidden="true" focusable="false">
    <defs><radialGradient id="mg" cx="38%" cy="28%" r="85%"><stop offset="0" stop-color="#FFFDFA"/><stop offset="1" stop-color="#F1E7DC"/></radialGradient></defs>
    <ellipse class="m-ombre" cx="62" cy="104" rx="34" ry="4" fill="#1A1A1A" opacity=".08"/>
    <g class="m-corps">
      <path d="M60 8c28 0 50 17 50 40S88 88 60 88c-6 0-11.5-.7-16.5-2.1L22 97l5.5-17.5C16.6 72.2 10 61 10 48 10 25 32 8 60 8z" fill="url(#mg)" stroke="#1A1A1A" stroke-opacity=".08" stroke-width="1.5"/>
      <g class="m-joues" opacity=".5"><ellipse cx="36" cy="58" rx="7" ry="4" fill="#F2B4A4"/><ellipse cx="84" cy="58" rx="7" ry="4" fill="#F2B4A4"/></g>
      <g class="m-yeux"><g class="m-cligne"><circle cx="46" cy="46" r="5.5" fill="#1A1A1A"/><circle cx="74" cy="46" r="5.5" fill="#1A1A1A"/></g></g>
    </g>
  </svg>`;
  const tous = [];
  function monter(racine = document) {
    racine.querySelectorAll("[data-mascotte]:not(.m-ok)").forEach((el) => {
      el.classList.add("m-ok");
      el.innerHTML = SVG;
      tous.push(el);
    });
  }
  let px = innerWidth / 2, py = innerHeight / 3, prevu = false;
  function regarder() {
    prevu = false;
    for (let i = tous.length - 1; i >= 0; i--) {
      const el = tous[i];
      if (!el.isConnected) { tous.splice(i, 1); continue; }
      const r = el.getBoundingClientRect();
      const dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height * .42);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260);
      const y = el.querySelector(".m-yeux");
      if (y) y.setAttribute("transform", `translate(${(dx / d) * 7 * k} ${(dy / d) * 5 * k})`);
    }
  }
  addEventListener("pointermove", (e) => { px = e.clientX; py = e.clientY; if (!prevu) { prevu = true; requestAnimationFrame(regarder); } }, { passive: true });
  addEventListener("scroll", () => { if (!prevu) { prevu = true; requestAnimationFrame(regarder); } }, { passive: true });
  // Sans souris, la mascotte regarde ailleurs de temps en temps. Puis vous.
  setInterval(() => {
    if (matchMedia("(hover: hover)").matches) return;
    const fixe = Math.random() < .35;
    px = fixe ? innerWidth / 2 : Math.random() * innerWidth;
    py = fixe ? innerHeight * .2 : Math.random() * innerHeight;
    regarder();
  }, 2600);
  window.Mascotte = { monter, regarder };
  monter();
  regarder();
  new MutationObserver(() => { monter(); regarder(); }).observe(document.body, { childList: true, subtree: true });
})();
