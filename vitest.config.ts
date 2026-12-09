import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const directorioRaiz = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(directorioRaiz, 'src'),
      '@domain': path.resolve(directorioRaiz, 'src/domain'),
      '@application': path.resolve(directorioRaiz, 'src/application'),
      '@infrastructure': path.resolve(directorioRaiz, 'src/infrastructure'),
      '@modules': path.resolve(directorioRaiz, 'src/modules'),
      '@shared': path.resolve(directorioRaiz, 'src/shared'),
      'virtual:pwa-register': path.resolve(
        directorioRaiz,
        'src/test/mocks/pwaRegister.ts',
      ),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
    css: true,
  },
});
