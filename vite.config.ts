import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig, loadEnv} from 'vite';
import trackerConfig from './config/tracker.config.json' with {type: 'json'};

type BuildMode = 'development' | 'staging' | 'production';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

function resolveMode(rawMode: string): BuildMode {
  if (rawMode === 'development' || rawMode === 'staging' || rawMode === 'production') {
    return rawMode;
  }
  return 'production';
}

export const trackerAliases = {
  '@': path.resolve(ROOT_DIR, 'src'),
  '@components': path.resolve(ROOT_DIR, 'src/components'),
  '@config': path.resolve(ROOT_DIR, 'src/config'),
  '@data': path.resolve(ROOT_DIR, 'src/data'),
  '@utils': path.resolve(ROOT_DIR, 'src/utils'),
  '@assets': path.resolve(ROOT_DIR, 'src/assets'),
};

export default defineConfig(({mode}) => {
  const activeMode = resolveMode(mode);
  const env = loadEnv(activeMode, ROOT_DIR, 'VITE_');
  const envBuild = trackerConfig.environments[activeMode];
  const compileTarget = trackerConfig.targets[activeMode];
  const datasetSize = Number(env.VITE_DATASET_SIZE || trackerConfig.datasetSize);

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs still resolve
      // in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Public compile-time metadata injected from externalized config (no secrets).
    define: {
      __TRACKER_BUILD_META__: JSON.stringify({
        mode: activeMode,
        target: compileTarget,
        assetInlineLimitBytes: trackerConfig.assetInlineLimitBytes,
        chunkSizeWarningLimitKb: trackerConfig.chunkSizeWarningLimitKb,
        cssCodeSplit: trackerConfig.cssCodeSplit,
        datasetSize,
        sourceMapEnabled: envBuild.enableSourceMap,
        minified: envBuild.minify,
      }),
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: trackerAliases,
    },
    build: {
      target: compileTarget,
      sourcemap: envBuild.enableSourceMap,
      minify: envBuild.minify ? 'esbuild' : false,
      cssCodeSplit: trackerConfig.cssCodeSplit,
      assetsInlineLimit: trackerConfig.assetInlineLimitBytes,
      chunkSizeWarningLimit: trackerConfig.chunkSizeWarningLimitKb,
      rollupOptions: {
        output: {
          entryFileNames: 'assets/[name]-[hash].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
          manualChunks(id: string): string | undefined {
            if (id.includes('node_modules')) {
              if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) {
                return 'vendor-react';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              return 'vendor-misc';
            }
            if (id.includes('/src/data/')) {
              return 'tracker-data';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
