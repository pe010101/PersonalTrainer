import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // GitHub Pages serves the app from /<repository name>/
  base: '/PersonalTrainer/',
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: ['./tests/setup.ts'], clearMocks: true },
});
