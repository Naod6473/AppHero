// Construit l'app 28 pour le site. Lancé par scripts/build.mjs (voir "build" dans app.json).
// Résultat dans dist/ : la page de présentation à la racine, le jeu (projet Vite de source/) dans jeu/.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { execSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "source");
const out = join(here, "dist");
const run = (cmd) => execSync(cmd, { cwd: source, stdio: "inherit" });

// Les dépendances du jeu (Three.js, Vite, MediaPipe), telles que figées dans package-lock.json.
// En local, on garde celles déjà installées pour ne pas tout retélécharger à chaque build.
// --include=dev : le build du site tourne avec NODE_ENV=production, et sans ça npm laisserait Vite de côté.
if (process.env.CI || !existsSync(join(source, "node_modules"))) run("npm ci --include=dev --no-audit --no-fund");
run("npm run build");

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ["index.html", "logo.svg", "media"]) cpSync(join(here, f), join(out, f), { recursive: true });
cpSync(join(source, "dist"), join(out, "jeu"), { recursive: true });
console.log("Voie rapide : page et jeu prêts dans dist/");
