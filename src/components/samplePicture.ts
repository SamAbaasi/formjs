/** A drawn floor plan (800 × 500) used by the image annotation demos: no network request. */
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
<rect width="800" height="500" fill="#F4F1EA"/>
<g fill="none" stroke="#5B5A57" stroke-width="6"><rect x="40" y="40" width="720" height="420"/><path d="M420 40v170M420 290v170M40 250h240M340 250h80"/></g>
<g fill="#E3DED3" stroke="#8C877C" stroke-width="2"><rect x="470" y="80" width="60" height="140" rx="4"/><rect x="545" y="80" width="60" height="140" rx="4"/><rect x="620" y="80" width="60" height="140" rx="4"/></g>
<g fill="#CFC8BA"><rect x="80" y="300" width="150" height="70" rx="6"/><rect x="80" y="80" width="200" height="110" rx="6"/></g>
<g fill="#5B5A57" font-family="Arial, sans-serif" font-size="20" font-weight="700"><text x="490" y="250">Racks A · B · C</text><text x="95" y="215">Desk area</text><text x="95" y="395">Store</text><text x="520" y="400">Plant room</text></g>
<circle cx="700" cy="380" r="26" fill="none" stroke="#8C877C" stroke-width="4"/><path d="M688 380h24M700 368v24" stroke="#8C877C" stroke-width="4"/>
<path d="M300 250a40 40 0 0 1 40-40" fill="none" stroke="#8C877C" stroke-width="2" stroke-dasharray="5 4"/>
</svg>`;
export const SAMPLE_PICTURE = 'data:image/svg+xml,' + encodeURIComponent(svg.replace(/\n/g, ''));
