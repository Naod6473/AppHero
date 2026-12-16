// Aperçu organisateur : le code admin pose le cookie d'aperçu (48 h), puis on ouvre l'app choisie.
import "./common.js";
import { DAYS, TZ } from "../../shared/calendar.js";

const $ = (id) => document.getElementById(id);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
for (const d of DAYS) {
  const o = document.createElement("option");
  o.value = `/${d.id}`;
  o.textContent = `App ${d.id}${d.date === today ? " (aujourd'hui)" : ""}`;
  if (d.date === today) o.selected = true;
  $("app").append(o);
}

$("f").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("msg").textContent = "…";
  const r = await fetch("/api/admin/preview", { method: "POST", headers: { authorization: `Bearer ${$("code").value.trim()}` } }).catch(() => null);
  if (!r || !r.ok) {
    $("msg").textContent = r?.status === 429 ? "Trop d'essais aujourd'hui." : "Code incorrect.";
    return;
  }
  $("msg").textContent = "C'est bon ! Ouverture…";
  location.href = $("app").value;
});
