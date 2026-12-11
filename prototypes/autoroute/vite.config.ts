import { defineConfig } from "vite";
// base relative : le jeu marche aussi bien à la racine que dans apps/NN-nom/.
export default defineConfig({ base: "./", build: { target: "es2022", chunkSizeWarningLimit: 900 } });
