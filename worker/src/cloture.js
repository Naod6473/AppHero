// Le challenge est terminé : quand CLOSED vaut "1" (wrangler.jsonc), l'accueil devient la page sobre
// qui liste les apps, et les pages du défi (roue, tirage, bilan…) y renvoient. Les apps, elles, restent en ligne.
const DEFI = /^\/(roue|tirage|bilan|rideau|cloture|apercu)(\/|$)/;

export async function cloture(env, url) {
  if (env.CLOSED !== "1") return null;
  if (url.pathname === "/") {
    const page = await env.ASSETS.fetch(new Request(new URL("/cloture/", url)));
    return new Response(page.body, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
  }
  if (DEFI.test(url.pathname)) return new Response(null, { status: 302, headers: { location: `${url.origin}/`, "cache-control": "no-store" } });
  return null;
}
