import {fileURLToPath} from 'node:url';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import {tailwindReferencePlugin} from './vite/tailwind-reference-plugin.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: {enabled: true},
  devServer: {
    port: 3660,
  },
  nitro: {
    experimental: {
      websocket: true,
    },
  },
  components: {
    dirs: [
      {
        path: '~/components/deck',
        global: true,
      },
      '~/components',
    ],
  },
  modules: ['@nuxt/eslint', '@nuxt/icon', '@vueuse/nuxt', '@nuxt/image', 'nuxt-mongoose'],
  router: {
    options: {
      linkExactActiveClass: 'is-active',
      linkActiveClass: 'is-p-active',
    },
  },
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindReferencePlugin(path.join(dirname, 'app/assets/css/main.css')), tailwindcss()],
  },
  postcss: {
    plugins: {
      '@tailwindcss/postcss': {},
    },
  },
});
