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
    <p class="ck-t">We use cookies to better understand your feelings.</p>
    <p class="ck-s">And your exes'. MeetIA and its 1,412 partners analyze them to improve other people's agents.</p>
    <div class="ck-detail" hidden>
      <label><span><b>Feelings cookies</b>Mandatory</span><input type="checkbox" checked disabled></label>
      <label><span><b>Ex cookies</b>Mandatory, for comparison</span><input type="checkbox" checked disabled></label>
      <label><span><b>Doubt cookies</b>Recommended by Mitya</span><input type="checkbox" checked disabled></label>
      <label><span><b>Jealousy cookies</b>Shared with TindIA</span><input type="checkbox" checked disabled></label>
    </div>
    <div class="ck-b">
      <button type="button" class="btn ck-ok">Accept</button>
      <button type="button" class="btn btn-blanc ck-ok">Accept these too</button>
    </div>
    <button type="button" class="ck-perso">Customize</button>`;
  (dansApp || document.body).appendChild(b);
  const fermer = () => {
    try { localStorage.setItem(CLE, String(Date.now())); } catch {}
    b.querySelector(".ck-t").textContent = "Thank you. Your feelings are now better understood.";
    b.querySelector(".ck-s").textContent = "You can change your mind in 13 months.";
    b.querySelector(".ck-b").remove(); b.querySelector(".ck-perso").remove(); b.querySelector(".ck-detail").remove();
    setTimeout(() => { b.classList.add("sort"); setTimeout(() => b.remove(), 400); }, 1800);
  };
  b.querySelectorAll(".ck-ok").forEach((x) => x.onclick = fermer);
  b.querySelector(".ck-perso").onclick = (e) => {
    b.querySelector(".ck-detail").hidden = false;
    e.currentTarget.textContent = "Reject all";
    e.currentTarget.onclick = () => { b.querySelector(".ck-s").textContent = "Rejection recorded. It has been accepted."; setTimeout(fermer, 900); };
  };
})();
