import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BASE_PATH lets the same build run at "/" locally and at "/formjs/" on GitHub Pages.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  resolve: {
    // form-js, the properties panel and our entries must share ONE Preact instance.
    dedupe: ['preact', 'preact/hooks', 'preact/compat']
  },
  server: { port: 5173, strictPort: true },
  build: { chunkSizeWarningLimit: 1500 }
});
