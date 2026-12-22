/**
 * The published pages carry their text as plain HTML (scripts/spa-fallback.mjs), for search
 * engines and for the first seconds. React replaces #root when it starts; the loading state
 * shows this text again until the live page is ready, so what the reader began to read stays.
 */
const node = typeof document === 'undefined' ? null : document.querySelector<HTMLElement>('#root [data-static]');
let saved: { path: string; html: string } | null = node ? { path: node.dataset.static!.replace(/(.)\/$/, '$1'), html: node.innerHTML } : null;

/** The text the page was opened with, while the reader is still on it. */
export const staticText = (path: string) => (saved && saved.path === path ? saved.html : null);
/** The first page has arrived: later visits load as usual. */
export const dropStatic = () => { saved = null; };
/** On the page that was opened: how long ago the reader saw its first picture, in ms. Otherwise 0. */
export const sinceFirstPaint = () => {
  const first = saved && performance.getEntriesByType('paint')[0];
  return first ? Math.max(0, performance.now() - first.startTime) : 0;
};
