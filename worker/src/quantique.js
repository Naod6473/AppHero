// Quantiqué ? (app 16) : on colle le lien d'un site, on regarde s'il est exposé aux risques
// de l'ordinateur quantique dont parle Cloudflare.
//
// 1. Échange de clés : l'API Cloudflare Radar fait une vraie poignée de main TLS avec le site et dit
//    s'il accepte X25519MLKEM768 (post-quantique). Sinon, ce qui passe aujourd'hui peut être
//    enregistré et déchiffré plus tard (« enregistrer maintenant, déchiffrer plus tard »).
// 2. Certificat : le dernier certificat publié dans les journaux publics (Cert Spotter) dit quelle clé
//    signe l'identité du site (RSA, ECDSA… tous cassables par un ordinateur quantique).
// 3. Une requête vers la page d'accueil pour savoir qui sert le site (Cloudflare devant ou pas).
//
// Rien n'est enregistré : le résultat est gardé une heure dans le cache du Worker, c'est tout.

import { connect } from "cloudflare:sockets";

const APP = "16";
const MAX_PER_NET = 120; // tests par réseau et par jour
const TTL = 3600;

export async function quantique(request, env, ctx, now, route, h) {
  if (!h.released(APP, now) && !(await h.preview(request, env, now))) return h.json({ error: "Pas encore sorti." }, 404);
  if (route !== "GET /api/quantique/check") return h.json({ error: "Route inconnue." }, 404);

  const url = new URL(request.url);
  const host = cleanHost(url.searchParams.get("u") || "");
  if (!host) return h.json({ error: "Ce lien ne ressemble pas à l'adresse d'un site." }, 400);

  const cache = caches.default;
  const key = new Request(`https://apphero.cloud/api/quantique/cache/v2/${encodeURIComponent(host)}`);
  const cached = await cache.match(key);
  if (cached) return cached;

  const day = h.parisDate(now);
  const { ipHash } = await h.ipHashFor(request, env, `quantique|${day}`);
  if ((await h.hit(env, day, `q16:${ipHash.slice(0, 24)}`)) > MAX_PER_NET)
    return h.json({ error: "Beaucoup de tests depuis ce réseau aujourd'hui. Reviens demain !" }, 429);

  let [kex, cert, web] = await Promise.all([radar(env, host).then((k) => (k.ok ? k : probe(host))), certificate(host, now), homepage(host)]);
  // Sans réponse de Radar, un site servi par Cloudflare accepte le post-quantique côté visiteurs
  // (activé partout chez Cloudflare) : on le dit, en précisant que c'est déduit.
  if (!kex.ok && web.cloudflare) kex = { ok: true, pq: true, kexName: "X25519MLKEM768", inferred: true, bugs: {} };
  // Vu depuis un Worker, l'en-tête « server » peut valoir « cloudflare » même pour un site qui n'y est pas.
  // Si notre propre poignée de main a abouti, le site n'est pas chez Cloudflare (sinon la socket est refusée).
  if (kex.own && web.cloudflare) { web.cloudflare = false; if (/cloudflare/i.test(web.server || "")) web.server = null; }
  const body = { host, testedAt: new Date(now).toISOString(), kex, cert, web };
  const res = h.json(body, 200, { "cache-control": `public, max-age=${TTL}` });
  // On ne garde en cache que les tests qui ont abouti.
  if (kex.ok) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

// --------------------------------------------------------------- le lien

function cleanHost(raw) {
  let s = String(raw).trim().slice(0, 300);
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = "https://" + s;
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  // Un vrai nom de domaine public : pas d'adresse IP, pas de réseau local.
  if (!/^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(host)) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|test|invalid|example)$/.test(host)) return null;
  return host;
}

// --------------------------------------------------------------- 1. échange de clés

async function radar(env, host) {
  if (!env.CF_RADAR_TOKEN) return { ok: false, reason: "nokey" };
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/radar/post_quantum/tls/support?host=${encodeURIComponent(host)}`, {
      headers: { authorization: `Bearer ${env.CF_RADAR_TOKEN}` },
      signal: AbortSignal.timeout(15000),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j?.success || !j.result) {
      const msg = j?.errors?.[0]?.message || "";
      return { ok: false, reason: r.status === 401 || r.status === 403 ? "nokey" : "unreachable", detail: msg.slice(0, 200) };
    }
    const x = j.result;
    return {
      ok: true,
      pq: !!x.pq,
      kex: x.kex ?? null,
      kexName: x.kexName || null,
      bugs: { hrrFailure: !!x.bugs?.hrrFailure, splitClientHello: !!x.bugs?.splitClientHello, unknownKeyshare: !!x.bugs?.unknownKeyshare },
    };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

// --------------------------------------------------------------- 2. certificat

async function certificate(host, now) {
  try {
    const r = await fetch(
      `https://api.certspotter.com/v1/issuances?domain=${encodeURIComponent(host)}&expand=cert&expand=issuer`,
      { headers: { "user-agent": "apphero-quantique" }, signal: AbortSignal.timeout(8000) },
    );
    if (!r.ok) return { ok: false, reason: r.status === 429 ? "busy" : "none" };
    const list = await r.json();
    // Le plus récent qui est encore valable.
    const live = (Array.isArray(list) ? list : [])
      .filter((c) => !c.revoked && Date.parse(c.not_after) > now && c.cert?.data)
      .sort((a, b) => Date.parse(b.not_before) - Date.parse(a.not_before));
    if (!live.length) return { ok: false, reason: "none" };
    const c = live[0];
    const info = parseCert(c.cert.data);
    return {
      ok: true,
      issuer: c.issuer?.friendly_name || c.issuer?.name || null,
      notBefore: c.not_before,
      notAfter: c.not_after,
      ...info,
    };
  } catch {
    return { ok: false, reason: "none" };
  }
}

const OIDS = {
  "1.2.840.113549.1.1.1": "RSA",
  "1.2.840.10045.2.1": "ECDSA",
  "1.3.101.112": "Ed25519",
  "1.3.101.113": "Ed448",
  "2.16.840.1.101.3.4.3.17": "ML-DSA-44",
  "2.16.840.1.101.3.4.3.18": "ML-DSA-65",
  "2.16.840.1.101.3.4.3.19": "ML-DSA-87",
  "1.2.840.10045.3.1.7": "P-256",
  "1.3.132.0.34": "P-384",
  "1.3.132.0.35": "P-521",
  "1.2.840.113549.1.1.11": "RSA + SHA-256",
  "1.2.840.113549.1.1.12": "RSA + SHA-384",
  "1.2.840.113549.1.1.13": "RSA + SHA-512",
  "1.2.840.113549.1.1.10": "RSA-PSS",
  "1.2.840.10045.4.3.2": "ECDSA + SHA-256",
  "1.2.840.10045.4.3.3": "ECDSA + SHA-384",
  "1.2.840.10045.4.3.4": "ECDSA + SHA-512",
};

// Lecture DER minimale : juste ce qu'il faut pour trouver la clé publique du certificat.
function parseCert(b64) {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const tlv = (p) => {
    const tag = bin[p];
    let len = bin[p + 1];
    let off = p + 2;
    if (len & 0x80) {
      const n = len & 0x7f;
      len = 0;
      for (let i = 0; i < n; i++) len = len * 256 + bin[off + i];
      off += n;
    }
    return { tag, start: off, end: off + len };
  };
  const children = (node) => {
    const out = [];
    for (let p = node.start; p < node.end; ) {
      const c = tlv(p);
      out.push(c);
      p = c.end;
    }
    return out;
  };
  const oid = (node) => {
    const b = bin.subarray(node.start, node.end);
    const parts = [Math.floor(b[0] / 40), b[0] % 40];
    let v = 0;
    for (let i = 1; i < b.length; i++) {
      v = v * 128 + (b[i] & 0x7f);
      if (!(b[i] & 0x80)) {
        parts.push(v);
        v = 0;
      }
    }
    return parts.join(".");
  };
  try {
    const cert = tlv(0);
    const [tbs, sigAlg] = children(cert);
    const t = children(tbs);
    const i = t[0].tag === 0xa0 ? 1 : 0; // version facultative
    const spki = t[i + 5];
    const [alg, bits] = children(spki);
    const [algOid, params] = children(alg);
    const keyOid = oid(algOid);
    const key = OIDS[keyOid] || keyOid;
    let size = null;
    let curve = null;
    if (key === "RSA") {
      const seq = tlv(bits.start + 1); // on saute l'octet « bits inutilisés »
      const n = children(seq)[0];
      let len = n.end - n.start;
      if (bin[n.start] === 0) len--;
      size = len * 8;
    } else if (key === "ECDSA" && params?.tag === 0x06) {
      curve = OIDS[oid(params)] || oid(params);
    }
    const sOid = oid(children(sigAlg)[0]);
    return { key, size, curve, sig: OIDS[sOid] || sOid };
  } catch {
    return { key: null, size: null, curve: null, sig: null };
  }
}

// --------------------------------------------------------------- 3. qui sert le site

async function homepage(host) {
  try {
    const r = await fetch(`https://${host}/`, {
      method: "HEAD",
      redirect: "manual",
      headers: { "user-agent": "Mozilla/5.0 (compatible; apphero-quantique/1.0; +https://apphero.cloud/apps/16-quantique/)" },
      signal: AbortSignal.timeout(6000),
    });
    const server = (r.headers.get("server") || "").slice(0, 60);
    const cf = /cloudflare/i.test(server) || r.headers.has("cf-ray");
    return { ok: true, status: r.status, server: server || null, cloudflare: cf, hsts: r.headers.has("strict-transport-security") };
  } catch {
    return { ok: false };
  }
}

// --------------------------------------------------------------- 1 bis. notre propre poignée de main

// Sans clé Radar (ou si Radar ne répond pas) : on envoie nous-mêmes au site un « bonjour » TLS 1.3
// qui propose X25519MLKEM768 en premier, et on lit sa réponse. Il garde notre proposition : il est
// post-quantique. Il nous demande une autre clé (HelloRetryRequest) : il ne l'est pas.
// Les Workers ne peuvent pas ouvrir de connexion vers une adresse Cloudflare : pour ces sites-là,
// on s'en remet à l'en-tête « server: cloudflare » (voir plus haut).
const GROUPS = { 0x11ec: "X25519MLKEM768", 0x6399: "X25519Kyber768Draft00", 0x001d: "X25519", 0x0017: "P-256", 0x0018: "P-384", 0x0019: "P-521", 0x001e: "X448" };
const HRR = "cf21ad74e59a6111be1d8c021e65b891c2a211167abb8c5e079e09e2c8a8339c";

function clientHello(host) {
  const u16 = (n) => [n >> 8, n & 255];
  const u24 = (n) => [n >> 16, (n >> 8) & 255, n & 255];
  const rand = (n) => [...crypto.getRandomValues(new Uint8Array(n))];
  const ext = (type, body) => [...u16(type), ...u16(body.length), ...body];
  const name = [...new TextEncoder().encode(host)];
  // Clé ML-KEM-768 « vide » (tous les coefficients à zéro, donc valide) + une clé X25519 au hasard.
  const share = [...new Array(1152).fill(0), ...rand(32), ...rand(32)];
  const groups = [0x11ec, 0x001d, 0x0017, 0x0018];
  const sigs = [0x0403, 0x0804, 0x0401, 0x0503, 0x0805, 0x0501, 0x0806, 0x0601, 0x0807];
  const exts = [
    ...ext(0x0000, [...u16(name.length + 3), 0, ...u16(name.length), ...name]),
    ...ext(0x000a, [...u16(groups.length * 2), ...groups.flatMap(u16)]),
    ...ext(0x000d, [...u16(sigs.length * 2), ...sigs.flatMap(u16)]),
    ...ext(0x0010, [0, 9, 8, ...new TextEncoder().encode("http/1.1")]),
    ...ext(0x002b, [2, 3, 4]),
    ...ext(0x002d, [1, 1]),
    ...ext(0x0033, [...u16(share.length + 4), ...u16(0x11ec), ...u16(share.length), ...share]),
  ];
  const body = [3, 3, ...rand(32), 32, ...rand(32), 0, 6, 0x13, 1, 0x13, 2, 0x13, 3, 1, 0, ...u16(exts.length), ...exts];
  const hs = [1, ...u24(body.length), ...body];
  return new Uint8Array([0x16, 3, 1, ...u16(hs.length), ...hs]);
}

async function probe(host) {
  let socket;
  try {
    socket = connect({ hostname: host, port: 443 });
    const writer = socket.writable.getWriter();
    await writer.write(clientHello(host));
    const reader = socket.readable.getReader();
    let buf = new Uint8Array(0);
    const deadline = Date.now() + 8000;
    // On lit jusqu'à avoir le premier enregistrement TLS en entier.
    while (true) {
      if (buf.length >= 5) {
        const need = 5 + ((buf[3] << 8) | buf[4]);
        if (buf.length >= need) break;
      }
      const left = deadline - Date.now();
      if (left <= 0) throw new Error("timeout");
      const r = await Promise.race([reader.read(), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), left))]);
      if (r.done) break;
      const next = new Uint8Array(buf.length + r.value.length);
      next.set(buf);
      next.set(r.value, buf.length);
      buf = next;
    }
    if (buf.length < 5) return { ok: false, reason: "unreachable" };
    if (buf[0] === 0x15) return { ok: true, pq: false, kexName: "pas de TLS 1.3", tls13: false, bugs: {}, own: true };
    if (buf[0] !== 0x16 || buf[5] !== 0x02) return { ok: false, reason: "unreachable" };
    // ServerHello : version(2) random(32) session(1+n) suite(2) compression(1) extensions
    let p = 9;
    p += 2;
    const random = [...buf.subarray(p, p + 32)].map((b) => b.toString(16).padStart(2, "0")).join("");
    p += 32;
    p += 1 + buf[p];
    p += 3;
    const end = p + 2 + ((buf[p] << 8) | buf[p + 1]);
    p += 2;
    let group = null;
    let v13 = false;
    while (p + 4 <= end) {
      const type = (buf[p] << 8) | buf[p + 1];
      const len = (buf[p + 2] << 8) | buf[p + 3];
      if (type === 0x0033) group = (buf[p + 4] << 8) | buf[p + 5];
      if (type === 0x002b) v13 = true;
      p += 4 + len;
    }
    if (!v13) return { ok: true, pq: false, kexName: "TLS 1.2", tls13: false, bugs: {}, own: true };
    const name = GROUPS[group] || (group != null ? `groupe 0x${group.toString(16)}` : null);
    const pq = random !== HRR && group === 0x11ec;
    return { ok: true, pq, kex: group, kexName: name, tls13: true, bugs: {}, own: true };
  } catch {
    return { ok: false, reason: "unreachable" };
  } finally {
    try {
      socket?.close();
    } catch {}
  }
}
