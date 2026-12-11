// Miss Prono : saisie des résultats officiels par l'organisateur (code organisateur, jamais stocké).
{
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  let token = "", C = [], top15 = [], top5 = [], final = [];
  function toast(m) {
    const t = $("toast");
    t.textContent = m;
    t.hidden = false;
    clearTimeout(toast.h);
    toast.h = setTimeout(() => (t.hidden = true), 3000);
  }
  async function call(method, body) {
    const res = await fetch("/api/admin/missprono/results", {
      method,
      headers: { authorization: `Bearer ${token}`, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || "Oups, réessaie."), { status: res.status });
    return data;
  }
  const label = (id) => `${esc(C[id].region)}`;
  function chip(id, on, n) {
    return `<button type="button" data-id="${id}" class="${on ? "on" : ""}" aria-pressed="${on}">${n ? `<b>${n}</b>` : ""}${label(id)}</button>`;
  }
  function draw() {
    $("g15").innerHTML = C.map((_, id) => chip(id, top15.includes(id))).join("");
    $("g5").innerHTML = top15.length === 15 ? top15.map((id) => chip(id, top5.includes(id))).join("") : "";
    $("gf").innerHTML = top5.length === 5 ? top5.map((id) => chip(id, final.includes(id), final.includes(id) ? final.indexOf(id) + 1 : 0)).join("") : "";
    $("n15").textContent = `${top15.length}/15`;
    $("n5").textContent = `${top5.length}/5`;
    $("nf").textContent = `${final.length}/5`;
  }
  function showState(r, fromFile) {
    const name = (l) => (l && l.length ? l.map((id) => C[id]?.region).join(", ") : "—");
    $("state").innerHTML = `<p><b>En ligne actuellement</b>${fromFile ? " (fichier du site)" : ""}</p>
      <p class="small">Top 15 : ${esc(name(r.top15))}</p><p class="small">Top 5 : ${esc(name(r.top5))}</p><p class="small">Final : ${esc(name(r.final))}</p>
      <p class="small">Mis à jour : ${r.updatedAt ? new Date(r.updatedAt).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris" }) : "jamais"}</p>`;
  }
  async function load() {
    const d = await call("GET");
    const r = d.results || {};
    top15 = [...(r.top15 || [])];
    top5 = [...(r.top5 || [])];
    final = [...(r.final || [])];
    showState(r, JSON.stringify(r) === JSON.stringify(d.file));
    draw();
  }
  $("login").addEventListener("submit", async (e) => {
    e.preventDefault();
    token = $("tok").value.trim();
    try {
      const cfg = await (await fetch("/api/missprono/config")).json();
      C = cfg.candidates;
      await load();
      $("login").hidden = true;
      $("app").hidden = false;
    } catch (err) {
      toast(err.message);
    }
  });
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button[data-id]");
    if (b) {
      const id = +b.dataset.id, g = b.parentElement.id;
      const tog = (l, max) => (l.includes(id) ? l.splice(l.indexOf(id), 1) : l.length < max ? l.push(id) : toast(`Déjà ${max} : retire une candidate d'abord.`));
      if (g === "g15") tog(top15, 15);
      if (g === "g5") tog(top5, 5);
      if (g === "gf") tog(final, 5);
      top5 = top5.filter((x) => top15.includes(x));
      if (top15.length < 15) top5 = [];
      final = final.filter((x) => top5.includes(x));
      if (top5.length < 5) final = [];
      return draw();
    }
    try {
      if (e.target.id === "save") {
        if (top15.length && top15.length !== 15) return toast("Le top 15 doit compter 15 candidates (ou 0).");
        if (top5.length && top5.length !== 5) return toast("Le top 5 doit compter 5 candidates (ou 0).");
        const d = await call("PUT", { top15: top15.length ? top15 : null, top5: top5.length ? top5 : null, final: final.length ? final : null, source: $("src").value });
        showState(d.results, false);
        toast("Enregistré : les scores sont à jour.");
      }
      if (e.target.id === "reload") {
        await load();
        toast("Rechargé.");
      }
      if (e.target.id === "reset") {
        if (!confirm("Effacer les résultats saisis ici et revenir au fichier du site ?")) return;
        await call("PUT", { reset: true });
        await load();
        toast("Résultats effacés.");
      }
    } catch (err) {
      toast(err.message);
    }
  });
}
