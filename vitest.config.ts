import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vitest/config';
import {defineVitestProject} from '@nuxt/test-utils/config';
import {playwright} from '@vitest/browser-playwright';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          environment: 'node',
          include: ['test/unit/**/*.test.js'],
          setupFiles: ['test/unit/setup.js'],
        },
        resolve: {
          alias: {
            // nuxt-mongoose's real model factory; it only depends on mongoose
            '#nuxt/mongoose': fileURLToPath(new URL('node_modules/nuxt-mongoose/dist/runtime/server/services/model.js', import.meta.url)),
          },
        },
      },
      await defineVitestProject({
        test: {
          name: 'browser',
          include: ['test/browser/**/*.test.js'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{browser: 'chromium'}],
          },
        },
      }),
    ],
  },
});
