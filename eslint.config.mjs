// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs';
import nuxtConfig from 'eslint-config-kswedberg/flat/nuxt.mjs';
import vitest from '@vitest/eslint-plugin';

export default withNuxt(
  ...nuxtConfig,
  {
    files: ['test/**'],
    plugins: {vitest},
    rules: vitest.configs.recommended.rules,
  },
);
