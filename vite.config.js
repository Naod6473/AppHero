import { defineConfig } from "vite";
import { resolve } from "node:path";
import { readApps } from "./scripts/apps.mjs";

// La page de fin liste les apps publiées : la liste est écrite dans la page au moment du build.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]).replace(/ ([!?:;»])/g, "&nbsp;$1").replace(/« /g, "«&nbsp;");
const listeApps = {
  name: "liste-apps",
  transformIndexHtml(html) {
    if (!html.includes("<!-- APPS -->")) return html;
    // L'app 01 est le site lui-même, et Miss Prono range son logo avec ses pages.
    const apps = readApps().apps.filter((a) => a.status !== "brouillon" && a.id !== "01");
    const li = apps.map(
      (a) => `<li><a href="/apps/${a.slug}/"><img src="${a.logo || "/missprono/icon.svg"}" width="48" height="48" alt="" loading="lazy"><span><b>${esc(a.title)}</b><small>${esc(a.tagline)}</small></span></a></li>`,
    );
    return html.replace("<!-- APPS -->", li.join("\n      "));
  },
};

// Le site (accueil, roue, 404) vit dans site/. Les apps ne passent pas par Vite :
// scripts/build.mjs les copie telles quelles dans dist/apps/.
export default defineConfig({
  root: "site",
  publicDir: "public",
  plugins: [listeApps],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "site/index.html"),
        roue: resolve(import.meta.dirname, "site/roue/index.html"),
        notfound: resolve(import.meta.dirname, "site/404.html"),
        legal: resolve(import.meta.dirname, "site/mentions-legales/index.html"),
        stats: resolve(import.meta.dirname, "site/stats/index.html"),
        bilan: resolve(import.meta.dirname, "site/bilan/index.html"),
        tirage: resolve(import.meta.dirname, "site/tirage/index.html"),
        rideau: resolve(import.meta.dirname, "site/rideau/index.html"),
        cloture: resolve(import.meta.dirname, "site/cloture/index.html"),
        apercu: resolve(import.meta.dirname, "site/apercu/index.html"),
      },
    },
  },
  server: {
    // En dev, l'API tourne dans `npm run preview` (wrangler dev, port 8787).
    proxy: { "/api": "http://localhost:8787" },
  },
});
