import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { assertBrowserEnvironment, protectClientOutput } from './scripts/client-secret-check.js';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  assertBrowserEnvironment(env);
  const url = env.VITE_SUPABASE_URL || env.SUPABASE_URL || '';
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY || '';
  if (key && !key.startsWith('sb_publishable_')) {
    const claims = key.split('.')[1];
    if (!claims || JSON.parse(Buffer.from(claims, 'base64url')).role !== 'anon') {
      throw new Error('Use a Supabase publishable or legacy anon key for the browser.');
    }
  }
  return {
    define: {
      __SUPABASE_URL__: JSON.stringify(url),
      __SUPABASE_KEY__: JSON.stringify(key),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon-192.png', 'icon-512.png'],
        workbox: { globPatterns: ['**/*.{js,css,html,png,webp,woff2}'] },
        manifest: {
          name: 'ShelfSense', short_name: 'ShelfSense',
          description: 'Inventory copilot for small retailers.',
          theme_color: '#f5f6f0', background_color: '#f5f6f0',
          start_url: '/app', display: 'standalone',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
          ],
        },
      }),
      protectClientOutput(env),
    ],
  };
});
