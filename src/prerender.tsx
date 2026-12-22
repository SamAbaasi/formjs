/** Home as plain HTML, with its header and footer, for its published page (scripts/spa-fallback.mjs). The app does not load this file. */
import { renderToStaticMarkup } from 'react-dom/server';
import App from './App';

export const home = () => renderToStaticMarkup(<App />);
