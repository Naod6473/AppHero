// MeetIA : la bannière de « cookies ». Satirique : aucun cookie n'est posé, le choix est gardé en localStorage.
(() => {
  "use strict";
  const CLE = "meetia.cookies";
  try { if (localStorage.getItem(CLE)) return; } catch { return; }
  const dansApp = document.querySelector(".app");
  const b = document.createElement("div");
  b.className = "cookies" + (dansApp ? " dans-app" : "");
  b.setAttribute("role", "dialog");
  b.setAttribute("aria-label", "Cookies");
  b.innerHTML = `
    <p class="ck-t">Usamos cookies para entender mejor tus sentimientos.</p>
    <p class="ck-s">Y los de tus ex. MeetIA y sus 1.412 socios los analizan para mejorar el agente de los demás.</p>
    <div class="ck-detail" hidden>
      <label><span><b>Cookies de sentimientos</b>Obligatorias</span><input type="checkbox" checked disabled></label>
      <label><span><b>Cookies de ex</b>Obligatorias, para comparar</span><input type="checkbox" checked disabled></label>
      <label><span><b>Cookies de duda</b>Recomendadas por Mitya</span><input type="checkbox" checked disabled></label>
      <label><span><b>Cookies de celos</b>Compartidas con TindIA</span><input type="checkbox" checked disabled></label>
    </div>
    <div class="ck-b">
      <button type="button" class="btn ck-ok">Aceptar</button>
      <button type="button" class="btn btn-blanc ck-ok">Aceptar también</button>
    </div>
    <button type="button" class="ck-perso">Personalizar</button>`;
  (dansApp || document.body).appendChild(b);
  const fermer = () => {
    try { localStorage.setItem(CLE, String(Date.now())); } catch {}
    b.querySelector(".ck-t").textContent = "Gracias. Tus sentimientos ahora se entienden mejor.";
    b.querySelector(".ck-s").textContent = "Podrás cambiar de opinión dentro de 13 meses.";
    b.querySelector(".ck-b").remove(); b.querySelector(".ck-perso").remove(); b.querySelector(".ck-detail").remove();
    setTimeout(() => { b.classList.add("sort"); setTimeout(() => b.remove(), 400); }, 1800);
  };
  b.querySelectorAll(".ck-ok").forEach((x) => x.onclick = fermer);
  b.querySelector(".ck-perso").onclick = (e) => {
    b.querySelector(".ck-detail").hidden = false;
    e.currentTarget.textContent = "Rechazar todo";
    e.currentTarget.onclick = () => { b.querySelector(".ck-s").textContent = "Rechazo registrado. Ha sido aceptado."; setTimeout(fermer, 900); };
  };
})();
