import { defineConfig, Plugin } from 'vite';

// `npm run build:web` makes a light build for hosting: PixiJS from a CDN, font from Google Fonts.
const PIXI_CDN = 'https://cdn.jsdelivr.net/npm/pixi.js@8.23.0/dist/pixi.min.mjs';

export default defineConfig(({ mode }) => {
  const web = mode === 'web';
  const fontLink: Plugin = {
    name: 'web-font',
    transformIndexHtml: (html) =>
      html.replace('</head>', '  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Silkscreen:wght@400;700&display=swap" />\n</head>'),
  };
  return {
    base: './',
    plugins: web ? [fontLink] : [],
    build: {
      target: 'es2022',
      outDir: web ? 'dist-web' : 'dist',
      rollupOptions: web ? { external: ['pixi.js'], output: { paths: { 'pixi.js': PIXI_CDN } } } : {},
    },
  };
});
