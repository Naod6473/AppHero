// Miss Prono (app 25) : salons entre amis, pronostics top 3/5/10/15, paris bonus et classement général.
// Les résultats officiels viennent de shared/missprono-resultats.json (mis à jour et redéployé pendant l'émission).
import RESULTS from "../../shared/missprono-resultats.json";
import { CANDIDATES, FORMATS, LOCK_AT, BONUS, POINTS, score, bonusScore, stage } from "../../shared/missprono.js";

const APP = "25";
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} .'’_-]{0,17}$/u;
const ROOM_RE = /^[A-HJ-NP-Z2-9]{5}$/;
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_PLAYERS_PER_NET = 40; // pseudos créés par réseau et par jour (une famille, une soirée)
const MAX_ROOMS_PER_NET = 15;
const MAX_ROOM_SIZE = 60;
const BOARD_SIZE = 100;

const locked = (now) => now >= Date.parse(LOCK_AT);
const randomCode = () => {
  const b = crypto.getRandomValues(new Uint8Array(5));
  return [...b].map((x) => CODE_ABC[x % CODE_ABC.length]).join("");
};
const cleanName = (s) => String(s || "").trim().replace(/\s+/g, " ");
const parse = (s, d) => {
  try {
    return JSON.parse(s);
  } catch {
    return d;
  }
};

function validPicks(picks, fmt) {
  if (!Array.isArray(picks) || picks.length !== fmt) return false;
  const seen = new Set();
  for (const c of picks) {
    if (!Number.isInteger(c) || c < 0 || c >= CANDIDATES.length || seen.has(c)) return false;
    seen.add(c);
  }
  return true;
}

async function who(request, env, h) {
  const token = request.headers.get("x-mp-token") || "";
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
  return await env.DB.prepare("SELECT id, name, bets FROM mp_players WHERE token_hash = ?").bind(await h.sha256(token)).first();
}

async function picksOf(env, player) {
  const { results } = await env.DB.prepare("SELECT fmt, picks FROM mp_picks WHERE player = ?").bind(player).all();
  const out = {};
  for (const r of results || []) out[r.fmt] = parse(r.picks, []);
  return out;
}

async function roomView(env, code, now, me) {
  const room = await env.DB.prepare("SELECT code, name, fmt, host, outcome FROM mp_rooms WHERE code = ?").bind(code).first();
  if (!room) return null;
  const { results } = await env.DB.prepare(
    `SELECT p.id, p.name, p.bets, k.picks FROM mp_members m JOIN mp_players p ON p.id = m.player
     LEFT JOIN mp_picks k ON k.player = p.id AND k.fmt = ? WHERE m.room = ? ORDER BY m.joined_at`,
  ).bind(room.fmt, code).all();
  const outcome = parse(room.outcome, {});
  const reveal = locked(now);
  const players = (results || []).map((r) => {
    const picks = parse(r.picks, null);
    const bets = parse(r.bets, {});
    const s = score(picks || [], RESULTS);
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
  return { code: room.code, name: room.name, fmt: room.fmt, isHost: !!me && me.id === room.host, outcome, players };
}

async function board(env, fmt) {
  const { results } = await env.DB.prepare(
    "SELECT p.name, k.picks FROM mp_picks k JOIN mp_players p ON p.id = k.player WHERE k.fmt = ?",
  ).bind(fmt).all();
  const rows = (results || []).map((r) => {
    const picks = parse(r.picks, []);
    return { name: r.name, pts: score(picks, RESULTS).pts, first: picks[0] };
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
    return { rank, name: r.name, pts: r.pts };
  });
  return { fmt, total, top, favorites };
}

export async function missprono(request, env, now, route, h) {
  if (!h.released(APP, now) && !(await h.preview(request, env, now))) return h.json({ error: "Pas encore sorti." }, 404);
  const day = h.parisDate(now);

  if (route === "GET /api/missprono/config")
    return h.json({ candidates: CANDIDATES, formats: FORMATS, lockAt: LOCK_AT, locked: locked(now), bonus: BONUS, points: POINTS, results: RESULTS, stage: stage(RESULTS), now },
      200, { "cache-control": "public, max-age=20" });

  const board_ = route.match(/^GET \/api\/missprono\/board\/(\d+)$/);
  if (board_) {
    const fmt = Number(board_[1]);
    if (!FORMATS.includes(fmt)) return h.json({ error: "Format inconnu." }, 400);
    return h.json(await board(env, fmt), 200, { "cache-control": "public, max-age=15" });
  }

  const roomGet = route.match(/^GET \/api\/missprono\/rooms\/([A-Z0-9]+)$/);
  if (roomGet) {
    if (!ROOM_RE.test(roomGet[1])) return h.json({ error: "Salon introuvable." }, 404);
    const me = await who(request, env, h);
    const view = await roomView(env, roomGet[1], now, me);
    return view ? h.json(view) : h.json({ error: "Salon introuvable." }, 404);
  }

  // Création du joueur : un pseudo, un jeton gardé dans le navigateur.
  if (route === "POST /api/missprono/players") {
    const input = await h.readJson(request);
    const name = cleanName(input?.name);
    if (!NAME_RE.test(name)) return h.json({ error: "Un pseudo de 1 à 18 lettres ou chiffres." }, 400);
    const { ipHash } = await h.ipHashFor(request, env, `missprono|${day}`);
    if ((await h.hit(env, day, `mpp:${ipHash.slice(0, 24)}`)) > MAX_PLAYERS_PER_NET)
      return h.json({ error: "Trop de joueurs créés depuis ce réseau aujourd'hui." }, 429);
    const id = crypto.randomUUID();
    const token = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await env.DB.prepare("INSERT INTO mp_players (id, token_hash, name, bets, ip_hash, created_at) VALUES (?, ?, ?, '{}', ?, ?)")
      .bind(id, await h.sha256(token), name, ipHash, now).run();
    return h.json({ token, name });
  }

  const me = await who(request, env, h);
  if (!me) return h.json({ error: "Joueur inconnu : choisis un pseudo." }, 401);

  if (route === "GET /api/missprono/me") {
    const { results } = await env.DB.prepare(
      "SELECT r.code, r.name, r.fmt, r.host = ? AS host FROM mp_members m JOIN mp_rooms r ON r.code = m.room WHERE m.player = ? ORDER BY m.joined_at DESC",
    ).bind(me.id, me.id).all();
    const picks = await picksOf(env, me.id);
    const scores = {};
    for (const f of Object.keys(picks)) scores[f] = score(picks[f], RESULTS);
    return h.json({ name: me.name, bets: parse(me.bets, {}), picks, scores, rooms: (results || []).map((r) => ({ ...r, host: !!r.host })) });
  }

  if (route === "PUT /api/missprono/me") {
    const input = await h.readJson(request);
    const name = cleanName(input?.name);
    if (!NAME_RE.test(name)) return h.json({ error: "Un pseudo de 1 à 18 lettres ou chiffres." }, 400);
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
    const input = await h.readJson(request);
    const fmt = Number(input?.fmt);
    const name = cleanName(input?.name) || `Salon de ${me.name}`;
    if (!FORMATS.includes(fmt)) return h.json({ error: "Format inconnu." }, 400);
    if (name.length > 30) return h.json({ error: "Nom de salon trop long (30 caractères)." }, 400);
    const { ipHash } = await h.ipHashFor(request, env, `missprono|${day}`);
    if ((await h.hit(env, day, `mpr:${ipHash.slice(0, 24)}`)) > MAX_ROOMS_PER_NET)
      return h.json({ error: "Trop de salons créés depuis ce réseau aujourd'hui." }, 429);
    for (let i = 0; i < 5; i++) {
      const code = randomCode();
      const r = await env.DB.prepare("INSERT OR IGNORE INTO mp_rooms (code, name, fmt, host, outcome, created_at) VALUES (?, ?, ?, ?, '{}', ?)")
        .bind(code, name, fmt, me.id, now).run();
      if (r.meta?.changes) {
        await env.DB.prepare("INSERT OR IGNORE INTO mp_members (room, player, joined_at) VALUES (?, ?, ?)").bind(code, me.id, now).run();
        return h.json({ code });
      }
    }
    return h.json({ error: "Réessaie dans un instant." }, 503);
  }

  const join = route.match(/^POST \/api\/missprono\/rooms\/([A-Z0-9]+)\/join$/);
  if (join) {
    const code = join[1];
    if (!ROOM_RE.test(code)) return h.json({ error: "Salon introuvable." }, 404);
    const room = await env.DB.prepare("SELECT fmt FROM mp_rooms WHERE code = ?").bind(code).first();
    if (!room) return h.json({ error: "Salon introuvable. Vérifie le code." }, 404);
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM mp_members WHERE room = ?").bind(code).first();
    if ((n?.n || 0) >= MAX_ROOM_SIZE) return h.json({ error: "Ce salon est complet." }, 409);
    await env.DB.prepare("INSERT OR IGNORE INTO mp_members (room, player, joined_at) VALUES (?, ?, ?)").bind(code, me.id, now).run();
    return h.json({ ok: true, fmt: room.fmt });
  }

  const leave = route.match(/^POST \/api\/missprono\/rooms\/([A-Z0-9]+)\/leave$/);
  if (leave) {
    await env.DB.prepare("DELETE FROM mp_members WHERE room = ? AND player = ?").bind(leave[1], me.id).run();
    return h.json({ ok: true });
  }

  // L'hôte valide ce qui est arrivé (paris bonus) pour son salon.
  const out = route.match(/^PUT \/api\/missprono\/rooms\/([A-Z0-9]+)\/outcome$/);
  if (out) {
    const room = await env.DB.prepare("SELECT host, outcome FROM mp_rooms WHERE code = ?").bind(out[1]).first();
    if (!room) return h.json({ error: "Salon introuvable." }, 404);
    if (room.host !== me.id) return h.json({ error: "Seul l'hôte du salon valide les paris bonus." }, 403);
    if (!locked(now)) return h.json({ error: "Les paris bonus se valident pendant l'émission, à partir de 21 h 10." }, 409);
    const input = await h.readJson(request);
    const bet = BONUS.find((b) => b.id === input?.bet);
    if (!bet || !(input.value === true || input.value === false || input.value === null)) return h.json({ error: "Pari inconnu." }, 400);
    const outcome = parse(room.outcome, {});
    if (input.value === null) delete outcome[bet.id];
    else outcome[bet.id] = input.value;
    await env.DB.prepare("UPDATE mp_rooms SET outcome = ? WHERE code = ?").bind(JSON.stringify(outcome), out[1]).run();
    return h.json({ ok: true, outcome });
  }

  return h.json({ error: "Route inconnue." }, 404);
}
