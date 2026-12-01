import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '@street-racing/shared-types': path.resolve(__dirname, 'packages/shared-types/src/index.ts'),
        '@street-racing/game-config': path.resolve(__dirname, 'packages/game-config/src/index.ts'),
        '@street-racing/physics': path.resolve(__dirname, 'packages/physics/src/index.ts'),
        '@street-racing/vehicle-system': path.resolve(__dirname, 'packages/vehicle-system/src/index.ts'),
        '@street-racing/game-engine': path.resolve(__dirname, 'packages/game-engine/src/index.ts'),
        '@street-racing/game-ui': path.resolve(__dirname, 'packages/game-ui/src/index.tsx'),
      },
    },
    optimizeDeps: {
      exclude: ['@dimforge/rapier3d-compat'],
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
