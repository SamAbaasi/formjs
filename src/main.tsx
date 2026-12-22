import './static'; // first: it reads the page's text before React replaces it
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from './router';
import App from './App';
import { applyCodeTheme } from './markdown';
import './styles/app.css';
import './styles/loading.css';

// GitHub Pages SPA fallback: 404.html stores the path in sessionStorage and loads index.html.
const redirect = sessionStorage.getItem('spa-redirect');
if (redirect) {
  sessionStorage.removeItem('spa-redirect');
  window.history.replaceState({}, '', redirect);
}

applyCodeTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider>
      <App />
    </RouterProvider>
  </StrictMode>
);
