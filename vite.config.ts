/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

// @bpmn-io/properties-panel ships its own copy of Preact and imports it with relative paths
// ("../preact/hooks"). form-js-editor renders the panel with the root Preact, so hooks
// from a second copy would crash. These rules send those imports to the root Preact:
// the Vite plugin covers the dev server, the build and Vitest; the esbuild plugin covers
// Vite's dependency pre-bundling, which resolves imports on its own.
const PANEL_PREACT = /^\.\.\/preact(\/(?:hooks|jsx-runtime|compat))?$/;
const fromPanel = (importer?: string) => !!importer && importer.includes('@bpmn-io/properties-panel');
const rootPreact = (id: string) => id.replace(/^\.\.\/preact/, 'preact');

const panelUsesRootPreact: Plugin = {
  name: 'properties-panel-root-preact',
  enforce: 'pre',
  resolveId(source, importer) {
    if (!PANEL_PREACT.test(source) || !fromPanel(importer)) return null;
    return this.resolve(rootPreact(source), `${root}index.html`, { skipSelf: true });
  }
};

// BASE_PATH lets the same build run at "/" locally and at "/formjs/" on GitHub Pages.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), panelUsesRootPreact],
  resolve: {
    // form-js, the properties panel and our entries must share ONE Preact instance.
    dedupe: ['preact', 'preact/hooks', 'preact/compat']
  },
  optimizeDeps: {
    include: ['@babel/parser'], // loaded late, on /components/your-own
    esbuildOptions: {
      plugins: [{
        name: 'properties-panel-root-preact',
        setup(build) {
          build.onResolve({ filter: PANEL_PREACT }, (args) => {
            if (!fromPanel(args.importer)) return undefined;
            return build.resolve(rootPreact(args.path), { kind: args.kind, resolveDir: root });
          });
        }
      }]
    }
  },
  // files that tests and builds write must not reload the page a test is reading
  server: { port: 5173, strictPort: true, watch: { ignored: ['**/test-results*/**', '**/dist*/**', '**/scripts/**'] }, warmup: { clientFiles: ['./src/main.tsx', './src/pages/*.tsx', './src/lab/*.tsx', './src/feel/*.tsx'] } },
  build: {
    chunkSizeWarningLimit: 1500,
    // the ready components come together: a hundred small files would be two hundred requests.
    // React has its own file, or it would be put in with them and every page would load all of them
    rollupOptions: { output: { manualChunks: (id) => (/\/own\/ready\/[^/]+\/[^/?]+$/.test(id) ? 'own-ready' : /\/node_modules\/(react|react-dom|scheduler)\/|commonjsHelpers/.test(id) ? 'react' : undefined) } }
  },
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    environment: 'node',
    // Run form-js and Preact through Vite so tests use the same single Preact as the app.
    server: { deps: { inline: [/@bpmn-io/, /preact/] } },
    // Vitest picks the panel's CommonJS "main"; use its ES module so the plugin above applies.
    alias: [{ find: /^@bpmn-io\/properties-panel$/, replacement: `${root}node_modules/@bpmn-io/properties-panel/dist/index.esm.js` }]
  }
});
