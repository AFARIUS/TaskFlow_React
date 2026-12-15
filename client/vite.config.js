import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import dns from 'node:dns';

dns.setDefaultResultOrder('verbatim');

export default defineConfig({
  plugins: [react()],

  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
});