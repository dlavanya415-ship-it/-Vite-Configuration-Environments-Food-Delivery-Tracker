import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vitest/config';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(ROOT_DIR, 'src'),
      '@components': path.resolve(ROOT_DIR, 'src/components'),
      '@config': path.resolve(ROOT_DIR, 'src/config'),
      '@data': path.resolve(ROOT_DIR, 'src/data'),
      '@utils': path.resolve(ROOT_DIR, 'src/utils'),
      '@assets': path.resolve(ROOT_DIR, 'src/assets'),
    },
  },
  define: {
    __TRACKER_BUILD_META__: JSON.stringify({
      mode: 'production',
      target: 'es2020',
      assetInlineLimitBytes: 4096,
      chunkSizeWarningLimitKb: 600,
      cssCodeSplit: true,
      datasetSize: 35000,
      sourceMapEnabled: false,
      minified: true,
    }),
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/__tests__/**/*.test.{ts,tsx}'],
    reporters: ['default'],
  },
});
