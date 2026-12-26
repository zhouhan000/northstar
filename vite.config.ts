import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'northstar-route-assets',
      apply: 'build',
      transformIndexHtml(_html, { bundle }) {
        return Object.values(bundle ?? {}).flatMap((chunk) =>
          chunk.type === 'chunk' &&
          chunk.isDynamicEntry &&
          ['Career', 'Income', 'Review'].includes(chunk.name)
            ? [
                {
                  tag: 'meta',
                  attrs: {
                    name: 'route-' + chunk.name,
                    content: './' + chunk.fileName,
                  },
                },
              ]
            : [],
        );
      },
    },
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-runtime',
              test: /\/node_modules\/(react|react-dom|scheduler)\//,
            },
          ],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'tests/data-layer/**'],
    setupFiles: ['./src/test/setup.ts'],
  },
});
