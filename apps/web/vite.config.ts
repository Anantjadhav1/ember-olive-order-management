import path from 'node:path';
import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv } from 'vite';

const repoRoot = path.resolve(import.meta.dirname, '../..');

export default defineConfig(({ mode }) => {
  // Load the shared root .env so the dev server and SSR loaders know where the API lives.
  const env = loadEnv(mode, repoRoot, '');
  const apiTarget = env.API_INTERNAL_URL || 'http://127.0.0.1:4000';
  process.env.API_INTERNAL_URL ??= apiTarget;

  return {
    plugins: [tailwindcss(), reactRouter()],
    resolve: {
      alias: { '~': path.resolve(import.meta.dirname, 'app') },
    },
    server: {
      port: Number(env.WEB_DEV_PORT || 5173),
      strictPort: true,
      // The browser only ever talks to this origin. /api and /socket.io are proxied to the
      // API, so the session cookie is first-party and no cross-site cookies are needed.
      proxy: {
        '/api': { target: apiTarget, xfwd: true },
        '/socket.io': { target: apiTarget, ws: true, xfwd: true },
      },
    },
    // three.js is only reached through a dynamic import; pre-bundle it so the dev server
    // does not reload the page the first time the signature-dessert scene loads.
    optimizeDeps: {
      include: ['three', 'three/addons/environments/RoomEnvironment.js'],
    },
    build: {
      chunkSizeWarningLimit: 600,
      // Never inline fonts as data: URIs; the CSP only allows fonts from 'self'.
      assetsInlineLimit: (filePath: string) => (/\.woff2?$/.test(filePath) ? false : undefined),
    },
  };
});
