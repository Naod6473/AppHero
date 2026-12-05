// IA Wrapped (app 18) : liens de partage et classement public anonyme.
// - Un Wrapped partagé est gardé 120 jours, lisible par qui a le lien (identifiant de 10 caractères au hasard).
// - Le classement ne garde que l'IA et le mot le plus utilisé de chaque Wrapped créé, sans rien d'autre.
//   Un mot n'apparaît qu'une fois tapé depuis au moins 3 réseaux différents.

const APP = "18";
const GARDE = 120 * 86400000;
const MAX_PARTAGES = 40; // liens créés par réseau et par jour
const MAX_VUS = 60; // Wrapped comptés par réseau et par jour
const MIN_RESEAUX = 3;
const CLES = new Set(["lang", "theme", "ia", "pseudo", "mot_le_plus_utilise", "mot_nb", "top_ordre", "phrase_numero_1", "autoriser_sans_lire_nb",
  "genre_annee", "humeur", "personnalite", "personnalite_desc", "top_pourcent", "session_la_plus_longue", "plus_gros_revirement",
  "vous_avez_raison_nb", "heures_ensemble", "mot_de_fin", "heure_de_pointe", "jour_intense", "jour_intense_nb", "jour_intense_sujet",
  "age_ia", "age_ia_pourquoi", "phase_1", "phase_2", "phase_3", "top_5", "comparaison"]);
const IAS = ["Claude", "ChatGPT", "Gemini", "Le Chat", "Perplexity", "Copilot", "Grok"];
// Mots jamais affichés dans le classement public (insultes, vulgarités courantes en fr/en/es).
const BANNIS = /^(merde|putain|pute|con|conne|connard|connasse|salope|encul\w*|nique|fdp|bite|couille\w*|chier|fuck\w*|shit|bitch|cunt|dick|ass|asshole|pussy|nigg\w*|fag\w*|mierda|puta|puto|joder|cabr[oó]n|co[ñn]o|pendejo|gilipollas|polla)$/i;

function idAuHasard() {
  const a = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = crypto.getRandomValues(new Uint8Array(10));
  return [...b].map((x) => a[x % a.length]).join("");
}
function nettoyer(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const out = {};
  for (const [k, v] of Object.entries(input)) {
    if (!CLES.has(k)) continue;
    if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.max(0, Math.min(1e12, v));
    else if (typeof v === "string") { const s = v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 240); if (s) out[k] = s; }
  }
  return Object.keys(out).length >= 3 ? out : null;
}
function iaNorm(s) {
  const k = String(s || "").toLowerCase();
  return IAS.find((n) => k.includes(n.toLowerCase())) || (/gpt|openai/.test(k) ? "ChatGPT" : /mistral/.test(k) ? "Le Chat" : "Autre");
}
function motNorm(s) {
  const m = String(s || "").trim().toLowerCase().normalize("NFC").replace(/^[«"'“\s]+|[»"'”.!?,;:\s]+$/g, "");
  return /^[\p{L}][\p{L}' -]{1,23}$/u.test(m) && !BANNIS.test(m) ? m : "";
}

export async function wrapped(request, env, now, route, h) {
  if (!h.released(APP, now) && !(await h.preview(request, env, now))) return h.json({ error: "Pas encore sorti." }, 404);
  const day = h.parisDate(now);

  if (route === "POST /api/wrapped/partage") {
    const data = nettoyer(await h.readJson(request));
    if (!data) return h.json({ error: "Wrapped invalide." }, 400);
    const json = JSON.stringify(data);
    if (json.length > 9000) return h.json({ error: "Wrapped trop long." }, 400);
    const { ipHash } = await h.ipHashFor(request, env, `wrapped|${day}`);
    if ((await h.hit(env, day, `w18p:${ipHash.slice(0, 24)}`)) > MAX_PARTAGES) return h.json({ error: "Trop de liens créés depuis ce réseau aujourd'hui." }, 429);
    const id = idAuHasard();
    await env.DB.prepare("DELETE FROM wrapped_partages WHERE created_at < ?").bind(now - GARDE).run();
    await env.DB.prepare("INSERT INTO wrapped_partages (id, data, created_at) VALUES (?, ?, ?)").bind(id, json, now).run();
    return h.json({ id });
  }

  const lien = route.match(/^GET \/api\/wrapped\/partage\/([A-Za-z0-9]{10})$/);
  if (lien) {
    const r = await env.DB.prepare("SELECT data, created_at FROM wrapped_partages WHERE id = ?").bind(lien[1]).first();
    if (!r || r.created_at < now - GARDE) return h.json({ error: "Ce Wrapped n'existe plus." }, 404);
    return h.json({ data: JSON.parse(r.data) }, 200, { "cache-control": "public, max-age=3600" });
  }

  if (route === "POST /api/wrapped/vu") {
    const input = (await h.readJson(request)) || {};
    const { ipHash } = await h.ipHashFor(request, env, "wrapped");
    if ((await h.hit(env, day, `w18v:${ipHash.slice(0, 24)}`)) > MAX_VUS) return h.json({ ok: true });
    await env.DB.prepare("INSERT INTO wrapped_stats (day, ia, mot, ip_hash, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(day, iaNorm(input.ia), motNorm(input.mot), ipHash, now).run();
    return h.json({ ok: true });
  }

  if (route === "GET /api/wrapped/classement") {
    const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM wrapped_stats").first();
    const ias = await env.DB.prepare(
      "SELECT ia, COUNT(DISTINCT ip_hash) AS n FROM wrapped_stats GROUP BY ia ORDER BY n DESC LIMIT 8").all();
    const mots = await env.DB.prepare(
      `SELECT mot, COUNT(DISTINCT ip_hash) AS n FROM wrapped_stats WHERE mot != '' GROUP BY mot
       HAVING n >= ? ORDER BY n DESC, mot LIMIT 10`).bind(MIN_RESEAUX).all();
    return h.json({ total: total?.n || 0, ias: ias.results || [], mots: mots.results || [] }, 200, { "cache-control": "public, max-age=30" });
  }
  return h.json({ error: "Route inconnue." }, 404);
}
