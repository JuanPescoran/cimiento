import { defineConfig, type Plugin } from 'vite';

const POLITICA =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'";

const politica: Plugin = {
  name: 'politica-de-contenido',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLITICA }, injectTo: 'head-prepend' }],
};

export default defineConfig({ base: './', plugins: [politica], build: { assetsInlineLimit: 0, modulePreload: { polyfill: false } } });
