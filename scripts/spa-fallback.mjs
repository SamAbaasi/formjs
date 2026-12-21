// GitHub Pages has no SPA routing: 404.html saves the requested path and loads index.html,
// which restores it (see src/main.tsx).
import { writeFileSync } from 'node:fs';
const base = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
writeFileSync('dist/404.html', `<!doctype html><meta charset="utf-8"><title>Form.js Field Guide</title><script>sessionStorage.setItem('spa-redirect', location.pathname + location.search + location.hash);location.replace('${base}');</script>`);
console.log('spa-fallback: dist/404.html');
