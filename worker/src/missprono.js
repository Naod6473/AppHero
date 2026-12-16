// Miss Prono (apphero.cloud/missprono) : salons entre amis, pronostics top 3/5/10/15, paris bonus et classement général.
// Résultats officiels : la ligne de mp_results (saisie par l'organisateur) si elle existe, sinon shared/missprono-resultats.json.
import RESULTS_FILE from "../../shared/missprono-resultats.json";
import { CANDIDATES, FORMATS, LOCK_AT, BONUS, POINTS, score, bonusScore, stage } from "../../shared/missprono.js";

const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} .'’_-]{0,17}$/u;
const ROOM_RE = /^[A-HJ-NP-Z2-9]{5}$/;
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_PLAYERS_PER_NET = 200; // pseudos créés par réseau et par jour (large : en 4G, beaucoup de joueurs partagent la même adresse)
const MAX_ROOMS_PER_NET = 15;
const MAX_ROOM_MISSES = 40; // codes de salon inconnus tentés par réseau et par jour
const MAX_RECOVER_TRIES = 15; // codes de récupération tentés par réseau et par jour
const MAX_ROOM_SIZE = 60;
const BOARD_SIZE = 100;
// Pseudos publics : on écarte les mots les plus grossiers (comparaison sans accents ni séparateurs).
const BANNED = ["connard", "connasse", "salope", "pute", "putain", "encule", "enculer", "batard", "nique", "niquer", "pede", "pd", "negre", "bougnoule", "youpin", "nazi", "hitler", "fdp", "ntm", "tg", "bite", "couille", "chatte", "salaud", "merde", "conne", "pouffiasse", "tapette", "gouine", "sexe", "porn"];

const lockTime = Date.parse(LOCK_AT);
const locked = (now) => now >= lockTime;
const randomCode = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => CODE_ABC[x % CODE_ABC.length]).join("");
const cleanName = (s) => String(s || "").normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, "").trim().replace(/\s+/g, " ");
const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
function nameError(name) {
  if (!NAME_RE.test(name)) return "Un pseudo de 1 à 18 lettres ou chiffres.";
  return rude(name) ? "Choisis un autre pseudo." : null;
}
function rude(name) {
  const words = fold(name).split(/[^a-z0-9]+/).filter(Boolean);
  const glued = fold(name).replace(/[^a-z0-9]/g, "");
  return words.some((w) => BANNED.includes(w)) || BANNED.some((b) => b.length >= 6 && glued.includes(b));
}
const parse = (s, d) => {
  try {
    return JSON.parse(s);
  } catch {
    return d;
  }
};
const pub = (id) => String(id).slice(0, 8); // identifiant public court (pour se reconnaître dans les classements)

function validPicks(picks, fmt) {
  if (!Array.isArray(picks) || picks.length !== fmt) return false;
  const seen = new Set();
  for (const c of picks) {
    if (!Number.isInteger(c) || c < 0 || c >= CANDIDATES.length || seen.has(c)) return false;
    seen.add(c);
  }
  return true;
}
function validList(list, max, within) {
  if (list === null) return true;
  if (!Array.isArray(list) || list.length > max) return false;
  const seen = new Set();
  for (const c of list) {
    if (!Number.isInteger(c) || c < 0 || c >= CANDIDATES.length || seen.has(c)) return false;
    if (within && !within.includes(c)) return false;
    seen.add(c);
  }
  return true;
}

async function results(env) {
  const row = await env.DB.prepare("SELECT data FROM mp_results WHERE id = 1").first();
  return row ? parse(row.data, RESULTS_FILE) : RESULTS_FILE;
}

async function who(request, env, h) {
  const token = request.headers.get("x-mp-token") || "";
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
  const th = await h.sha256(token);
  return await env.DB.prepare(
    "SELECT id, name, bets FROM mp_players WHERE token_hash = ?1 OR id = (SELECT player FROM mp_tokens WHERE token_hash = ?1) LIMIT 1",
  ).bind(th).first();
}
const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
const fmtCode = (c) => `${c.slice(0, 4)}-${c.slice(4)}`;
const normCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/O/g, "0").replace(/I/g, "1");

// Code de récupération : 8 caractères, montré au joueur ; seule son empreinte est gardée.
// Il est régénéré à chaque demande (l'ancien ne marche plus), puisqu'on ne peut pas le relire.
async function newRecovery(env, h, player, now) {
  for (let i = 0; i < 5; i++) {
    const code = randomCode(8).replace(/O/g, "0").replace(/I/g, "1");
    try {
      await env.DB.prepare(
        "INSERT INTO mp_recovery (player, code_hash, created_at) VALUES (?, ?, ?) ON CONFLICT (player) DO UPDATE SET code_hash = excluded.code_hash, created_at = excluded.created_at",
      ).bind(player, await h.sha256(`mp|${code}`), now).run();
      return fmtCode(code);
    } catch {
      // empreinte déjà prise (très improbable) : on retire un code
    }
  }
  return null;
}

async function picksOf(env, player) {
  const { results: rows } = await env.DB.prepare("SELECT fmt, picks FROM mp_picks WHERE player = ?").bind(player).all();
  const out = {};
  for (const r of rows || []) out[r.fmt] = parse(r.picks, []);
  return out;
}

async function roomView(env, code, now, me, res) {
  const room = await env.DB.prepare("SELECT code, name, fmt, host, outcome FROM mp_rooms WHERE code = ?").bind(code).first();
  if (!room) return null;
  const { results: rows } = await env.DB.prepare(
    `SELECT p.id, p.name, p.bets, k.picks FROM mp_members m JOIN mp_players p ON p.id = m.player
     LEFT JOIN mp_picks k ON k.player = p.id AND k.fmt = ? WHERE m.room = ? ORDER BY m.joined_at`,
  ).bind(roomFmt(room.fmt), code).all();
  const outcome = parse(room.outcome, {});
  const reveal = locked(now);
  const players = (rows || []).map((r) => {
    const picks = parse(r.picks, null);
    const bets = parse(r.bets, {});
    const s = score(picks || [], res);
    const bonus = bonusScore(bets, outcome);
    const mine = me && me.id === r.id;
    return {
      name: r.name,
      me: !!mine,
      host: r.id === room.host,
      ready: !!picks,
      // Les pronostics des autres restent cachés jusqu'au début de l'émission.
      picks: reveal || mine ? picks : null,
      pts: s.pts + bonus,
      prono: s.pts,
      bonus,
      detail: s.detail,
    };
  });
  players.sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name, "fr"));
  return { code: room.code, name: room.name, fmt: roomFmt(room.fmt), isHost: !!me && me.id === room.host, outcome, players };
}

async function board(env, fmt, res) {
  const { results: rows0 } = await env.DB.prepare(
    "SELECT p.id, p.name, k.picks FROM mp_picks k JOIN mp_players p ON p.id = k.player WHERE k.fmt = ?",
  ).bind(fmt).all();
  const rows = (rows0 || []).map((r) => {
    const picks = parse(r.picks, []);
    return { k: pub(r.id), name: r.name, pts: score(picks, res).pts, first: picks[0] };
  });
  // La projection : qui les joueurs voient en Miss France (n° 1 de leur pronostic).
  const favs = new Map();
  for (const r of rows) if (Number.isInteger(r.first)) favs.set(r.first, (favs.get(r.first) || 0) + 1);
  const total = rows.length;
  const favorites = [...favs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
    .map(([id, n]) => ({ id, pct: Math.round((100 * n) / total) }));
  rows.sort((a, b) => b.pts - a.pts || a.name.localeCompare(b.name, "fr"));
  let rank = 0, prev = null;
  const top = rows.slice(0, BOARD_SIZE).map((r, i) => {
    if (r.pts !== prev) { rank = i + 1; prev = r.pts; }
    return { rank, k: r.k, name: r.name, pts: r.pts };
  });
  return { fmt, total, top, favorites };
}

// Routes qui demandent un joueur connu. Toute autre route inconnue répond 404.
// Un salon créé avant le passage au format unique (top 5) se joue désormais en top 5.
const roomFmt = (f) => (FORMATS.includes(f) ? f : FORMATS[0]);

const AUTH_ROUTES = [
  /^GET \/api\/missprono\/me$/, /^PUT \/api\/missprono\/me$/, /^POST \/api\/missprono\/me\/code$/,
  /^PUT \/api\/missprono\/picks$/, /^PUT \/api\/missprono\/bets$/, /^POST \/api\/missprono\/rooms$/,
  /^POST \/api\/missprono\/rooms\/[^/]+\/(join|leave)$/, /^PUT \/api\/missprono\/rooms\/[^/]+\/outcome$/,
];

export async function missprono(request, env, now, route, h) {
  const day = h.parisDate(now);

  // ---- Organisateur (le garde du Worker a déjà vérifié le code organisateur).
  if (route === "GET /api/admin/missprono/results") return h.json({ results: await results(env), file: RESULTS_FILE });
  if (route === "PUT /api/admin/missprono/results") {
    const input = await h.readJson(request);
    if (input?.reset === true) {
      await env.DB.prepare("DELETE FROM mp_results WHERE id = 1").run();
      return h.json({ ok: true, results: RESULTS_FILE });
    }
    const top15 = input?.top15 ?? null, top5 = input?.top5 ?? null, final = input?.final ?? null;
    if (!validList(top15, 15) || (top15 && top15.length !== 12 && top15.length !== 15 && top15.length !== 0))
      return h.json({ error: "Le top 12 doit compter 12 candidates différentes." }, 400);
    if (!validList(top5, 5, top15 || undefined) || (top5 && top5.length !== 5))
      return h.json({ error: "Le top 5 doit compter 5 candidates du top 12." }, 400);
    if (!validList(final, 5, top5 || undefined) || (final && final.length < 1))
      return h.json({ error: "Le classement final doit venir du top 5 (la Miss en premier)." }, 400);
    const data = { top15: top15?.length ? top15 : null, top5, final, updatedAt: new Date(now).toISOString(), source: String(input?.source || "").slice(0, 200) || null };
    await env.DB.prepare("INSERT INTO mp_results (id, data, updated_at) VALUES (1, ?, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
      .bind(JSON.stringify(data), now).run();
    return h.json({ ok: true, results: data });
  }
  if (route.includes("/api/admin/")) return h.json({ error: "Route inconnue." }, 404);

  if (route === "GET /api/missprono/config") {
    const res = await results(env);
    return h.json({ candidates: CANDIDATES, formats: FORMATS, lockAt: LOCK_AT, locked: locked(now), bonus: BONUS, points: POINTS, results: res, stage: stage(res), now },
      200, { "cache-control": "public, max-age=10" });
  }

  const boardRoute = route.match(/^GET \/api\/missprono\/board\/(\d+)$/);
  if (boardRoute) {
    const fmt = Number(boardRoute[1]);
    if (!FORMATS.includes(fmt)) return h.json({ error: "Format inconnu." }, 400);
    // Petit cache partagé (quelques secondes) pour encaisser le direct.
    const cache = typeof caches !== "undefined" ? caches.default : null;
    const key = new Request(new URL(`/api/missprono/board/${fmt}?c=1`, request.url).toString());
    const hitRes = cache && (await cache.match(key));
    if (hitRes) return hitRes;
    const out = h.json(await board(env, fmt, await results(env)), 200, { "cache-control": "public, max-age=8" });
    if (cache) await cache.put(key, out.clone()).catch(() => {});
    return out;
  }

  const roomGet = route.match(/^GET \/api\/missprono\/rooms\/([^/]+)$/);
  if (roomGet) {
    const { ipHash } = await h.ipHashFor(request, env, `missprono|${day}`);
    const missKey = `mpm:${ipHash.slice(0, 24)}`;
    const missRow = await env.DB.prepare("SELECT n FROM quota WHERE day = ? AND key = ?").bind(day, missKey).first();
    if ((missRow?.n || 0) >= MAX_ROOM_MISSES) return h.json({ error: "Trop de codes essayés. Réessaie demain." }, 429);
    const code = roomGet[1].toUpperCase();
    const me = await who(request, env, h);
    const view = ROOM_RE.test(code) ? await roomView(env, code, now, me, await results(env)) : null;
    if (!view) {
      await h.hit(env, day, missKey);
      return h.json({ error: "Salon introuvable. Vérifie le code auprès de la personne qui t'a invité." }, 404);
    }
    return h.json(view);
  }

  // Création du joueur : un pseudo, un jeton gardé dans le navigateur, un code de récupération.
  if (route === "POST /api/missprono/players") {
    const input = await h.readJson(request);
    const name = cleanName(input?.name);
    const err = nameError(name);
    if (err) return h.json({ error: err }, 400);
    const { ipHash } = await h.ipHashFor(request, env, `missprono|${day}`);
    if ((await h.hit(env, day, `mpp:${ipHash.slice(0, 24)}`)) > MAX_PLAYERS_PER_NET)
      return h.json({ error: "Trop de joueurs créés depuis ce réseau aujourd'hui." }, 429);
    const id = crypto.randomUUID();
    const token = newToken();
    await env.DB.prepare("INSERT INTO mp_players (id, token_hash, name, bets, ip_hash, created_at) VALUES (?, ?, ?, '{}', ?, ?)")
      .bind(id, await h.sha256(token), name, ipHash, now).run();
    return h.json({ token, name, code: await newRecovery(env, h, id, now) });
  }

  // Retrouver son compte sur un autre navigateur avec le code de récupération.
  if (route === "POST /api/missprono/recover") {
    const { ipHash } = await h.ipHashFor(request, env, `missprono|${day}`);
    const key = `mpk:${ipHash.slice(0, 24)}`;
    const row = await env.DB.prepare("SELECT n FROM quota WHERE day = ? AND key = ?").bind(day, key).first();
    if ((row?.n || 0) >= MAX_RECOVER_TRIES) return h.json({ error: "Trop d'essais. Réessaie demain." }, 429);
    const input = await h.readJson(request);
    const code = normCode(input?.code);
    const found = code.length === 8
      ? await env.DB.prepare("SELECT r.player, p.name FROM mp_recovery r JOIN mp_players p ON p.id = r.player WHERE r.code_hash = ?").bind(await h.sha256(`mp|${code}`)).first()
      : null;
    if (!found) {
      await h.hit(env, day, key);
      return h.json({ error: "Code inconnu. Vérifie-le, il ressemble à ABCD-2345." }, 404);
    }
    const token = newToken();
    await env.DB.prepare("INSERT INTO mp_tokens (token_hash, player, created_at) VALUES (?, ?, ?)").bind(await h.sha256(token), found.player, now).run();
    return h.json({ token, name: found.name });
  }

  if (!AUTH_ROUTES.some((r) => r.test(route))) return h.json({ error: "Route inconnue." }, 404);
  const me = await who(request, env, h);
  if (!me) return h.json({ error: "Joueur inconnu : choisis un pseudo." }, 401);

  if (route === "GET /api/missprono/me") {
    const res = await results(env);
    const { results: rows } = await env.DB.prepare(
      "SELECT r.code, r.name, r.fmt, r.host = ? AS host FROM mp_members m JOIN mp_rooms r ON r.code = m.room WHERE m.player = ? ORDER BY m.joined_at DESC",
    ).bind(me.id, me.id).all();
    const picks = await picksOf(env, me.id);
    const scores = {};
    for (const f of Object.keys(picks)) scores[f] = score(picks[f], res);
    return h.json({ k: pub(me.id), name: me.name, bets: parse(me.bets, {}), picks, scores, rooms: (rows || []).map((r) => ({ ...r, fmt: roomFmt(r.fmt), host: !!r.host })) });
  }

  if (route === "POST /api/missprono/me/code") return h.json({ code: await newRecovery(env, h, me.id, now) });

  if (route === "PUT /api/missprono/me") {
    const input = await h.readJson(request);
    const name = cleanName(input?.name);
    const err = nameError(name);
    if (err) return h.json({ error: err }, 400);
    await env.DB.prepare("UPDATE mp_players SET name = ? WHERE id = ?").bind(name, me.id).run();
    return h.json({ ok: true, name });
  }

  if (route === "PUT /api/missprono/picks") {
    if (locked(now)) return h.json({ error: "L'émission a commencé : les pronostics sont verrouillés." }, 409);
    const input = await h.readJson(request);
    const fmt = Number(input?.fmt);
    if (!FORMATS.includes(fmt)) return h.json({ error: "Format inconnu." }, 400);
    if (!validPicks(input?.picks, fmt)) return h.json({ error: `Il faut ${fmt} candidates différentes.` }, 400);
    await env.DB.prepare(
      "INSERT INTO mp_picks (player, fmt, picks, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (player, fmt) DO UPDATE SET picks = excluded.picks, updated_at = excluded.updated_at",
    ).bind(me.id, fmt, JSON.stringify(input.picks), now).run();
    return h.json({ ok: true });
  }

  if (route === "PUT /api/missprono/bets") {
    if (locked(now)) return h.json({ error: "L'émission a commencé : les paris bonus sont verrouillés." }, 409);
    const input = await h.readJson(request);
    const bets = {};
    for (const b of BONUS) if (typeof input?.bets?.[b.id] === "boolean") bets[b.id] = input.bets[b.id];
    await env.DB.prepare("UPDATE mp_players SET bets = ? WHERE id = ?").bind(JSON.stringify(bets), me.id).run();
    return h.json({ ok: true, bets });
  }

  if (route === "POST /api/missprono/rooms") {
    if (locked(now)) return h.json({ error: "L'émission a commencé : place au direct." }, 409);
    const input = await h.readJson(request);
    const fmt = Number(input?.fmt);
    const name = cleanName(input?.name) || `Salon de ${me.name}`;
    if (!FORMATS.includes(fmt)) return h.json({ error: "Format inconnu." }, 400);
    if (name.length > 30) return h.json({ error: "Nom de salon trop long (30 caractères)." }, 400);
    if (rude(name)) return h.json({ error: "Choisis un autre nom de salon." }, 400);
    const { ipHash } = await h.ipHashFor(request, env, `missprono|${day}`);
    if ((await h.hit(env, day, `mpr:${ipHash.slice(0, 24)}`)) > MAX_ROOMS_PER_NET)
      return h.json({ error: "Trop de salons créés depuis ce réseau aujourd'hui." }, 429);
    for (let i = 0; i < 5; i++) {
      const code = randomCode(5);
      const r = await env.DB.prepare("INSERT OR IGNORE INTO mp_rooms (code, name, fmt, host, outcome, created_at) VALUES (?, ?, ?, ?, '{}', ?)")
        .bind(code, name, fmt, me.id, now).run();
      if (r.meta?.changes) {
        await env.DB.prepare("INSERT OR IGNORE INTO mp_members (room, player, joined_at) VALUES (?, ?, ?)").bind(code, me.id, now).run();
        return h.json({ code });
      }
    }
    return h.json({ error: "Réessaie dans un instant." }, 503);
  }

  // Le code peut arriver en minuscules ou avec un caractère en trop : on répond « introuvable », jamais « route inconnue ».
  const join = route.match(/^POST \/api\/missprono\/rooms\/([^/]+)\/join$/);
  if (join) {
    const code = join[1].toUpperCase();
    const bad = { error: "Salon introuvable. Vérifie le code auprès de la personne qui t'a invité." };
    if (!ROOM_RE.test(code)) return h.json(bad, 404);
    const { ipHash } = await h.ipHashFor(request, env, `missprono|${day}`);
    const missKey = `mpm:${ipHash.slice(0, 24)}`;
    const missRow = await env.DB.prepare("SELECT n FROM quota WHERE day = ? AND key = ?").bind(day, missKey).first();
    if ((missRow?.n || 0) >= MAX_ROOM_MISSES) return h.json({ error: "Trop de codes essayés. Réessaie demain." }, 429);
    const room = await env.DB.prepare("SELECT name, fmt FROM mp_rooms WHERE code = ?").bind(code).first();
    if (!room) {
      await h.hit(env, day, missKey);
      return h.json(bad, 404);
    }
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM mp_members WHERE room = ?").bind(code).first();
    if ((n?.n || 0) >= MAX_ROOM_SIZE) return h.json({ error: "Ce salon est complet." }, 409);
    await env.DB.prepare("INSERT OR IGNORE INTO mp_members (room, player, joined_at) VALUES (?, ?, ?)").bind(code, me.id, now).run();
    return h.json({ ok: true, fmt: roomFmt(room.fmt), name: room.name });
  }

  const leave = route.match(/^POST \/api\/missprono\/rooms\/([^/]+)\/leave$/);
  if (leave) {
    await env.DB.prepare("DELETE FROM mp_members WHERE room = ? AND player = ?").bind(leave[1].toUpperCase(), me.id).run();
    return h.json({ ok: true });
  }

  // L'hôte valide ce qui est arrivé (paris bonus) pour son salon.
  const out = route.match(/^PUT \/api\/missprono\/rooms\/([^/]+)\/outcome$/);
  if (out) {
    const outCode = out[1].toUpperCase();
    const room = await env.DB.prepare("SELECT host, outcome FROM mp_rooms WHERE code = ?").bind(outCode).first();
    if (!room) return h.json({ error: "Salon introuvable." }, 404);
    if (room.host !== me.id) return h.json({ error: "Seul l'hôte du salon valide les paris bonus." }, 403);
    if (!locked(now)) return h.json({ error: "Les paris bonus se valident pendant l'émission, à partir de 22 h 30." }, 409);
    const input = await h.readJson(request);
    const bet = BONUS.find((b) => b.id === input?.bet);
    if (!bet || !(input.value === true || input.value === false || input.value === null)) return h.json({ error: "Pari inconnu." }, 400);
    // Mise à jour d'un seul pari à la fois dans la base : deux validations envoyées coup sur coup ne s'écrasent pas.
    const path = `$.${bet.id}`;
    const fresh = input.value === null
      ? await env.DB.prepare("UPDATE mp_rooms SET outcome = json_remove(outcome, ?) WHERE code = ? RETURNING outcome").bind(path, outCode).first()
      : await env.DB.prepare("UPDATE mp_rooms SET outcome = json_set(outcome, ?, json(?)) WHERE code = ? RETURNING outcome").bind(path, input.value ? "true" : "false", outCode).first();
    return h.json({ ok: true, outcome: parse(fresh?.outcome, {}) });
  }

  return h.json({ error: "Route inconnue." }, 404);
}
