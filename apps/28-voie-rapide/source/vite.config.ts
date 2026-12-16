import { defineConfig } from "vite";
// base relative : le jeu marche aussi bien à la racine que dans apps/NN-nom/.
// Le worker du suivi du visage est un script classique : le moteur MediaPipe s'y charge avec importScripts.
export default defineConfig({ base: "./", build: { target: "es2022", chunkSizeWarningLimit: 900 }, worker: { format: "iife" } });
