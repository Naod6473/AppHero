// Le challenge est terminé : tant que CLOSED vaut "1" (wrangler.jsonc), tout le site mène à la page de fin.
// Rien n'est effacé : le code reste dans le dépôt, les données restent dans la base D1.

const HOME = "https://apphero.cloud/";

// Ce dont la page de fin et les mentions légales ont besoin. Tout le reste est fermé.
const OPEN = /^\/(assets\/.+|cloture\/ondine\.png|favicon\.svg|icon-(192|512)\.png|og\.jpg|manifest\.webmanifest|mentions-legales\/?)$/;

// QRocquis (app 06) s'est installée hors ligne chez ses visiteurs : ce remplaçant vide son cache et se retire.
const SW_PATH = "/apps/06-qrocquis/app/sw.js";
const SW_OFF = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("qrocquis")) await caches.delete(k);
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url).catch(() => {});
})()));
`;

export const isClosed = (env) => env.CLOSED === "1";

export async function closed(request, env, url) {
  // La vitrine de Mine (app 02) est sur son propre sous-domaine.
  if (url.hostname === "mine.apphero.cloud") return away(HOME);
  const path = url.pathname;
  if (path.startsWith("/api/")) return Response.json({ error: "Le challenge est terminé." }, { status: 410, headers: { "cache-control": "no-store" } });
  if (path === SW_PATH) return new Response(SW_OFF, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" } });
  if (path === "/") {
    const page = await env.ASSETS.fetch(new Request(new URL("/cloture/", url)));
    return new Response(page.body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  }
  if (OPEN.test(path)) return env.ASSETS.fetch(request);
  return away(`${url.origin}/`);
}

// 302 et sans cache : le jour où le site rouvre, les anciens liens remarchent aussitôt.
const away = (to) => new Response(null, { status: 302, headers: { location: to, "cache-control": "no-store" } });
