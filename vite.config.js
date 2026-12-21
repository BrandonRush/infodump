import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The Cloudflare plugin serves the site the way Cloudflare will (as a
  // Worker's static assets) and writes builds to .cloudflare/output/v1/.
  plugins: [react(), cloudflare()],
  build: {
    sourcemap: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
  },
});
