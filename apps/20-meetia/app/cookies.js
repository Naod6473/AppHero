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
    <p class="ck-t">Nous utilisons des cookies pour mieux comprendre vos sentiments.</p>
    <p class="ck-s">Et ceux de vos ex. MeetIA et ses 1 412 partenaires les analysent pour améliorer l'agent des autres.</p>
    <div class="ck-detail" hidden>
      <label><span><b>Cookies de sentiments</b>Obligatoires</span><input type="checkbox" checked disabled></label>
      <label><span><b>Cookies d'ex</b>Obligatoires, pour comparer</span><input type="checkbox" checked disabled></label>
      <label><span><b>Cookies de doute</b>Recommandés par Mitya</span><input type="checkbox" checked disabled></label>
      <label><span><b>Cookies de jalousie</b>Partagés avec TindIA</span><input type="checkbox" checked disabled></label>
    </div>
    <div class="ck-b">
      <button type="button" class="btn ck-ok">Accepter</button>
      <button type="button" class="btn btn-blanc ck-ok">Accepter aussi</button>
    </div>
    <button type="button" class="ck-perso">Personnaliser</button>`;
  (dansApp || document.body).appendChild(b);
  const fermer = () => {
    try { localStorage.setItem(CLE, String(Date.now())); } catch {}
    b.querySelector(".ck-t").textContent = "Merci. Vos sentiments sont désormais mieux compris.";
    b.querySelector(".ck-s").textContent = "Vous pourrez changer d'avis dans 13 mois.";
    b.querySelector(".ck-b").remove(); b.querySelector(".ck-perso").remove(); b.querySelector(".ck-detail").remove();
    setTimeout(() => { b.classList.add("sort"); setTimeout(() => b.remove(), 400); }, 1800);
  };
  b.querySelectorAll(".ck-ok").forEach((x) => x.onclick = fermer);
  b.querySelector(".ck-perso").onclick = (e) => {
    b.querySelector(".ck-detail").hidden = false;
    e.currentTarget.textContent = "Tout refuser";
    e.currentTarget.onclick = () => { b.querySelector(".ck-s").textContent = "Refus enregistré. Il a été accepté."; setTimeout(fermer, 900); };
  };
})();
