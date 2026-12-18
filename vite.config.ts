import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

export default defineConfig({
  base: './',
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: { host: true, port: 5190 },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // service worker propio (src/sw.ts) para recibir notificaciones push
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Nosotros',
        short_name: 'Nosotros',
        description: 'El espacio privado de la pareja: pregunta del día, recuerdos y planes. Cifrado de extremo a extremo.',
        lang: 'es-CL',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#1a0f1d',
        theme_color: '#1a0f1d',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    alias: {
      'jsr:@supabase/supabase-js@2': path.resolve(import.meta.dirname, 'supabase/functions/push/stubs.ts'),
      'npm:web-push@3.6.7': path.resolve(import.meta.dirname, 'supabase/functions/push/stubs.ts'),
    },
    environment: 'node', include: ['src/**/*.test.ts', 'supabase/**/*.test.ts'], testTimeout: 30000 },
});
