/** Drawings for the palette on 54 x 54, like the ones Form.js has. The svg around them is in kit/react-field.js. */
const box = 'x="13" y="18" width="28" height="18" rx="2.5"', dot = 'fill="currentColor" stroke="none"';
export const ICONS: Record<string, string> = {
  star: '<path d="m27 16 3.4 7 7.6 1.1-5.5 5.3 1.3 7.6-6.8-3.6-6.8 3.6 1.3-7.6-5.5-5.3 7.6-1.1z"/>',
  mood: `<circle cx="27" cy="27" r="11"/><path d="M22 30q5 4.5 10 0"/><circle cx="23" cy="24" r="1.3" ${dot}/><circle cx="31" cy="24" r="1.3" ${dot}/>`,
  gauge: '<path d="M16 34a12.5 12.5 0 1 1 22 0M27 30l5-7"/><circle cx="27" cy="30" r="1.5"/>',
  thumb: '<path d="M22 26v11h-5V26zm0 0 4-9.5c2 0 3 1.2 3 3V24h6a2.5 2.5 0 0 1 2.5 3l-1.5 8a2.5 2.5 0 0 1-2.5 2H22"/>',
  yesno: '<rect x="12" y="19" width="14" height="16" rx="2.5"/><rect x="28" y="19" width="14" height="16" rx="2.5"/><path d="m15.5 27 2.5 2.5 4.5-5M32 24l6 6m0-6-6 6"/>',
  switch: `<rect x="15" y="20" width="24" height="14" rx="7"/><circle cx="32" cy="27" r="3.5" ${dot}/>`,
  check: '<rect x="18" y="18" width="18" height="18" rx="3"/><path d="m22.5 27 3 3 6-6"/>',
  radio: `<circle cx="27" cy="27" r="9.5"/><circle cx="27" cy="27" r="4" ${dot}/>`,
  list: '<rect x="13" y="20" width="28" height="14" rx="2.5"/><path d="m31.5 25.5 2.5 2.5 2.5-2.5"/>',
  buttons: '<rect x="12" y="20" width="30" height="14" rx="2.5"/><path d="M22 20v14m10-14v14"/>',
  cards: '<rect x="13" y="16" width="13" height="22" rx="2.5"/><rect x="29" y="16" width="13" height="22" rx="2.5"/><path d="M16.5 32h6M32.5 32h6"/>',
  chips: '<rect x="12" y="17" width="16" height="8.5" rx="4.2"/><rect x="31" y="17" width="11" height="8.5" rx="4.2"/><rect x="12" y="29" width="11" height="8.5" rx="4.2"/><rect x="26" y="29" width="16" height="8.5" rx="4.2"/>',
  table: '<rect x="14" y="17" width="26" height="20" rx="2.5"/><path d="M14 23.5h26M14 30h26M23 17v20m8.5-20v20"/>',
  ranking: '<path d="M24 19h17M24 27h13M24 35h9M16 37V17m-3.5 3.5L16 17l3.5 3.5"/>',
  lists: '<rect x="12" y="17" width="11" height="20" rx="2"/><rect x="31" y="17" width="11" height="20" rx="2"/><path d="M24.5 27h5m-2-2 2 2-2 2"/>',
  week: `<path d="M14 21h26"/><circle cx="16" cy="30" r="3" ${dot}/><circle cx="24" cy="30" r="3"/><circle cx="32" cy="30" r="3" ${dot}/><circle cx="40" cy="30" r="3"/>`,
  color: '<path d="M27 15.5c4.5 5.5 7.5 9 7.5 13a7.5 7.5 0 0 1-15 0c0-4 3-7.5 7.5-13z"/>',
  palette: `<path d="M27 15.5a11.5 11.5 0 1 0 0 23c2.5 0 2.5-2 1.5-3.2-1-1.3-.5-3.3 1.5-3.3h3.5c3 0 5-2 5-5 0-6.5-5.5-11.5-11.5-11.5z"/><circle cx="21.5" cy="24" r="1.5" ${dot}/><circle cx="27" cy="20.5" r="1.5" ${dot}/><circle cx="32.5" cy="24" r="1.5" ${dot}/>`,
  slider: '<path d="M14 27h13m8 0h5"/><circle cx="31" cy="27" r="4"/>',
  range: '<path d="M12 27h4m8 0h6m8 0h4"/><circle cx="20" cy="27" r="4"/><circle cx="34" cy="27" r="4"/>',
  stepper: '<rect x="12" y="20" width="30" height="14" rx="2.5"/><path d="M15.5 27h5M33.5 27h5M36 24.5v5"/>',
  money: '<rect x="12" y="19" width="30" height="16" rx="2.5"/><circle cx="27" cy="27" r="4"/><path d="M16.5 23v8m21-8v8"/>',
  clock: '<circle cx="27" cy="27" r="11"/><path d="M27 20v7l5 3"/>',
  ruler: '<path d="m15 33 18-18 6 6-18 18zM20 28l2.5 2.5M24 24l2.5 2.5M28 20l2.5 2.5"/>',
  pie: '<path d="M25 17.5A10.5 10.5 0 1 0 36.5 29H25zM29.5 15v9.5H39A9.5 9.5 0 0 0 29.5 15z"/>',
  cart: '<path d="M13 17h4l3 15h15l3-10.5H18"/><circle cx="22" cy="37" r="1.8"/><circle cx="33" cy="37" r="1.8"/>',
  code: '<rect x="11" y="21" width="8" height="12" rx="1.5"/><rect x="23" y="21" width="8" height="12" rx="1.5"/><rect x="35" y="21" width="8" height="12" rx="1.5"/>',
  phone: '<path d="M20 16h4l2 6-3 2.5a15 15 0 0 0 6.5 6.5l2.5-3 6 2v4c0 2-1.5 3-3.5 3C25 37 17 29 17 19.5c0-2 1-3.5 3-3.5z"/>',
  tag: `<path d="M15 17h11l13 13-9.5 9.5L15 26z"/><circle cx="20.5" cy="22.5" r="1.7" ${dot}/>`,
  text: `<rect ${box}/><path d="M18 24h12m-12 5h8"/>`,
  counter: `<rect ${box}/><path d="M18 24h14m-14 4.5h6"/><path d="M34 32h3" stroke-width="2.6"/>`,
  format: '<path d="M21 17h7a5 5 0 0 1 0 10h-7zm0 10h8.5a5 5 0 0 1 0 10H21z"/>',
  braces: '<path d="M22 17c-3 0-4 1.5-4 4v3c0 2-1 3-3 3 2 0 3 1 3 3v3c0 2.5 1 4 4 4m10-20c3 0 4 1.5 4 4v3c0 2 1 3 3 3-2 0-3 1-3 3v3c0 2.5-1 4-4 4"/>',
  mask: '<path d="M18 19l-2.5 16M26 19l-2.5 16M14 24h14M13 30h14M33 22h7M33 27h7M33 32h7"/>',
  sign: '<path d="M13 35c5-10 9-18 11.5-16.5S19 33 21.5 33s4-7 6-7-.5 6 1.5 6 2.5-3.5 4.5-3.5.5 3 2.5 3h4M13 39h28"/>',
  document: '<path d="M19 15h11l6 6v18H19zM30 15v6h6M23 27h9M23 32h9"/>',
  calendar: '<rect x="16" y="18" width="22" height="20" rx="2.5"/><path d="M16 24.5h22M21.5 15v5m11-5v5"/>',
  dates: '<rect x="12" y="18" width="13" height="18" rx="2"/><rect x="29" y="18" width="13" height="18" rx="2"/><path d="M12 23.5h13M29 23.5h13M22 30h9.5m-2.5-2.5 2.5 2.5-2.5 2.5"/>',
  month: '<rect x="16" y="17" width="22" height="21" rx="2.5"/><path d="M16 23.5h22M21 28.5h2m3 0h2m3 0h2M21 33.5h2m3 0h2"/>',
  slots: '<rect x="13" y="17" width="12" height="8.5" rx="2"/><rect x="29" y="17" width="12" height="8.5" rx="2"/><rect x="13" y="29" width="12" height="8.5" rx="2"/><path d="M31 33.5l3 3 6-6.5"/>',
  cake: '<path d="M15 38h24M17 38V27h20v11M17 32c2.5 2 5 2 6.7 0 2.2 2 4.4 2 6.6 0 2 2 4.5 2 6.7 0M27 27v-6"/><path d="M27 15.5c1.5 2 1.5 3.5 0 4-1.5-.5-1.5-2 0-4z"/>',
  shop: '<path d="M16 25v13h22V25M14 23l2.5-7h21l2.5 7c0 1.8-1.5 3-3.2 3s-3.3-1.2-3.3-3c0 1.8-1.5 3-3.2 3S27 24.8 27 23c0 1.8-1.5 3-3.2 3s-3.3-1.2-3.3-3c0 1.8-1.5 3-3.2 3S14 24.8 14 23zM24 38v-7h6v7"/>',
  pin: '<path d="M27 39c-6-7-9-11-9-15a9 9 0 0 1 18 0c0 4-3 8-9 15z"/><circle cx="27" cy="24" r="3.2"/>',
  seat: '<path d="M19 16h12a3 3 0 0 1 3 3v9H19zM16 24v10h21v-6M19 34v4m15-4v4"/>',
  user: '<circle cx="27" cy="21.5" r="5.5"/><path d="M16 38c1-6 5-8.5 11-8.5S37 32 38 38"/>',
  heart: '<path d="M27 37.5c-7.5-5.5-11-9.5-11-14a6 6 0 0 1 11-3.3 6 6 0 0 1 11 3.3c0 4.5-3.5 8.5-11 14z"/>',
  mail: '<rect x="14" y="18" width="26" height="18" rx="2.5"/><path d="m15 20 12 9 12-9"/>',
  link: '<path d="m24 30 6-6M22.5 25l-4 4a5 5 0 0 0 7 7l3.5-3.5M31.5 29l4-4a5 5 0 0 0-7-7L25 21.5"/>',
  file: '<path d="M20 15h9l6 6v18H20zM29 15v6h6"/>',
  camera: '<path d="M14 21h6l2-3.5h10l2 3.5h6v16H14z"/><circle cx="27" cy="28.5" r="5"/>',
  search: '<circle cx="25" cy="25" r="8"/><path d="m31 31 7 7"/>',
  lock: '<rect x="18" y="25" width="18" height="13" rx="2.5"/><path d="M21.5 25v-4a5.5 5.5 0 0 1 11 0v4"/>',
  bell: '<path d="M19 33v-7a8 8 0 0 1 16 0v7l2.5 2.5h-21zM24.5 38a2.6 2.6 0 0 0 5 0"/>',
  flag: '<path d="M19 39V16h16l-3.5 5.5L35 27H19"/>',
  chart: '<path d="M15 38h24M19 38V28m5.5 10V20M30 38v-7m5.5 7V16"/>',
  globe: '<circle cx="27" cy="27" r="11"/><path d="M16 27h22M27 16c4.5 4.5 4.5 17.5 0 22-4.5-4.5-4.5-17.5 0-22z"/>',
  bank: '<path d="M14 23 27 15.5 40 23zM17.5 27v7m6.5-7v7m6-7v7m6.5-7v7M14 38h26"/>',
  idcard: '<rect x="13" y="17" width="28" height="20" rx="2.5"/><circle cx="20.5" cy="25" r="2.8"/><path d="M16.5 33c.6-2.6 2-3.6 4-3.6s3.4 1 4 3.6M29 23.5h8m-8 4.5h8m-8 4.5h5"/>',
  sim: '<path d="M19 15h11l6 6v18H19z"/><rect x="22.5" y="25" width="10" height="10" rx="1.5"/><path d="M27.5 25v10M22.5 30h10"/>',
  mobile: '<rect x="19" y="14.5" width="16" height="25" rx="3"/><path d="M25 18h4M26 35.5h2"/>',
  car: '<path d="M15 34v-5l3-1.5 3-6.5h12l3 6.5 3 1.5v5zM18.5 27.5h17"/><circle cx="20.5" cy="34.5" r="2.5"/><circle cx="33.5" cy="34.5" r="2.5"/>',
  barcode: '<path d="M14 18v18m4-18v14m3-14v14m5-14v14m3-14v14m5-14v14m3-14v14m3-14v18"/>',
  scan: '<path d="M14 21v-4h4m18 0h4v4m0 12v4h-4m-18 0h-4v-4M19 22v10m4-10v10m4-10v10m4-10v10m4-10v10"/>',
  users: '<circle cx="22.5" cy="22" r="4.5"/><path d="M13.5 36c.7-5 4-7.5 9-7.5s8.3 2.5 9 7.5M31.5 17.8a4.5 4.5 0 0 1 0 8.4M35 29.5c3 .8 4.9 3 5.5 6.5"/>',
  home: '<path d="M14 27 27 16l13 11M18 24.5V38h18V24.5M24 38v-8h6v8"/>',
  twice: '<rect x="13" y="16" width="28" height="9" rx="2.5"/><rect x="13" y="29" width="28" height="9" rx="2.5"/><path d="M18 20.5h9m-9 13h9m6-13h3m-3 13h3"/>',
  percent: '<path d="M34 18 20 36"/><circle cx="20.5" cy="21" r="3.5"/><circle cx="33.5" cy="33" r="3.5"/>',
  decide: '<circle cx="20" cy="27" r="7.5"/><path d="m16.8 27.2 2.3 2.3 4.3-4.7M33 21l8 12m0-12-8 12"/>',
  question: '<circle cx="27" cy="27" r="11"/><path d="M23.5 24.5a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.5M27 33.5v.2"/>',
  change: '<rect x="12" y="20" width="11" height="14" rx="2"/><rect x="32" y="20" width="10" height="14" rx="2" stroke-dasharray="3 2.5"/><path d="M24.5 27h6m-2.5-2.5 2.5 2.5-2.5 2.5"/>',
  matrix: `<rect x="16" y="16" width="22" height="22" rx="2"/><path d="M16 23.3h22M16 30.6h22M23.3 16v22M30.6 16v22"/><rect x="31.5" y="17" width="5.5" height="5.5" ${dot}/>`,
  compare: '<rect x="12" y="18" width="8" height="19" rx="2"/><rect x="23" y="14.5" width="8" height="22.5" rx="2"/><rect x="34" y="18" width="8" height="19" rx="2"/><path d="m25 25.5 1.5 1.5 2.5-3"/>',
  balance: '<path d="M27 16v21M20 38h14M16 21h22M16 21l-4 9h8zM38 21l-4 9h8z"/>',
  shield: '<path d="M27 15c4 3 7.5 4 11 4 0 9.5-3 16-11 20-8-4-11-10.5-11-20 3.5 0 7-1 11-4z"/><path d="m22.5 27 3.2 3.2 6-6.5"/>',
  notes: `<path d="M18 16v22"/><circle cx="18" cy="20" r="2" ${dot}/><circle cx="18" cy="28" r="2" ${dot}/><circle cx="18" cy="36" r="2" ${dot}/><path d="M24 20h15M24 28h15M24 36h9"/>`,
  receipt: '<path d="M18 15h18v24l-3-2-3 2-3-2-3 2-3-2-3 2zM22.5 21.5h9m-9 5h9m-9 5h4"/>',
  sun: '<circle cx="27" cy="27" r="5"/><path d="M27 15.5v3m0 17v3M15.5 27h3m17 0h3M19 19l2 2m12 12 2 2m0-16-2 2M21 33l-2 2"/>',
  hours: '<path d="M14 38h26M16 38v-9h4v9m2.5 0V22h4v16m2.5 0V26h4v12m2.5 0v-6h3v6"/>',
  road: '<path d="M20 16 14 38M34 16l6 22M27 17v4m0 4v5m0 4v4"/>',
  due: '<rect x="14" y="18" width="20" height="19" rx="2.5"/><path d="M14 24h20M19 15.5v4.5m10-4.5v4.5"/><circle cx="36" cy="34" r="6.5" fill="#fff"/><path d="M36 30.5V34l2.5 1.5"/>',
  timeline: `<path d="M17 27h20"/><circle cx="15" cy="27" r="3" ${dot}/><circle cx="39" cy="27" r="3"/><path d="M15 20v-2m24 2v-2M15 36v-2m24 2v-2"/>`,
  steps: '<rect x="12" y="17" width="12" height="7" rx="2"/><rect x="30" y="17" width="12" height="7" rx="2"/><rect x="30" y="30" width="12" height="7" rx="2"/><path d="M24 20.5h6M27 20.5v13h3"/>',
  suggest: `<rect x="13" y="16" width="28" height="9" rx="2.5"/><path d="M18 19v3.5"/><path d="M17 30h15m-15 5h11"/>`,
  bolt: '<path d="M29 14.5 18 29h8l-1.5 10.5L36 25h-8.5z"/>',
  paste: '<rect x="16" y="18" width="22" height="21" rx="2.5"/><path d="M23 20.5v-5h8v5zM21 26.5h12m-12 4h12m-12 4h7"/>',
  pairs: '<rect x="12" y="17" width="11" height="7" rx="2"/><rect x="26" y="17" width="16" height="7" rx="2"/><rect x="12" y="30" width="11" height="7" rx="2"/><rect x="26" y="30" width="16" height="7" rx="2"/>',
  unit: '<rect x="12" y="20" width="30" height="14" rx="2.5"/><path d="M31 20v14M16.5 27h9M34.5 25.5l2 2 2-2"/>',
  body: '<circle cx="27" cy="17.5" r="3.5"/><path d="M27 21c4 0 6 2 6 5v4h-2.5v9h-7v-9H21v-4c0-3 2-5 6-5zM15 16v23m-2-23h4m-4 23h4"/>',
  van: '<path d="M13 34V20h16v14M29 24h6l5 5.5V34h-3.5M21.5 34H31M13 34h3.5"/><circle cx="19" cy="34.5" r="2.5"/><circle cx="34" cy="34.5" r="2.5"/>',
  clipboard: '<rect x="16" y="17" width="22" height="22" rx="2.5"/><path d="M23 19v-4h8v4zM20.5 26l1.5 1.5 2.5-3M28 26h6M20.5 33l1.5 1.5 2.5-3M28 33h6"/>',
  meter: '<rect x="12" y="19" width="30" height="16" rx="2.5"/><path d="M19.5 19v16M27 19v16m7.5-16v16M15.8 24.5v5m7.5-5v5m7.5-5v5m7.5-5v5"/>',
  needle: '<circle cx="27" cy="27" r="11.5"/><path d="M27 27l5-5.5M19 31a9 9 0 0 1 .5-9M35 31a9 9 0 0 0-.5-9M23.5 34.5h7"/>',
  stamp: '<path d="M24 26c0-3-1.5-4-1.5-6.5a4.5 4.5 0 0 1 9 0C31.5 22 30 23 30 26h5a2 2 0 0 1 2 2v4H17v-4a2 2 0 0 1 2-2zM17 37h20"/>',
  stopwatch: '<circle cx="27" cy="29" r="9.5"/><path d="M27 29v-5M24 15.5h6M27 15.5v4M34.5 20.5l1.5-1.5"/>',
  target: `<path d="M14 36V24l5-6h16l5 6v12zM14 27h26"/><circle cx="33" cy="32" r="4.5" ${dot}/>`,
  photos: '<rect x="13" y="20" width="22" height="17" rx="2.5"/><path d="M19 20v-3.5h22V33h-6M13 33l6-6 5 5 3-3 8 7"/>',
  sides: '<rect x="12" y="18" width="18" height="12" rx="2"/><path d="M34 22h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H26a2 2 0 0 1-2-2M16 26h6m-6-3.5h3"/>',
  split: `<rect x="13" y="17" width="28" height="20" rx="2.5"/><path d="M27 14v26"/><path d="M27 17h11.5a2.5 2.5 0 0 1 2.5 2.5v15a2.5 2.5 0 0 1-2.5 2.5H27z" fill="currentColor" fill-opacity=".25" stroke="none"/><path d="m22.5 25-2 2 2 2m9-4 2 2-2 2"/>`,
  crop: '<path d="M20 14v20h20M14 20h20v20"/>',
  redact: `<rect x="14" y="17" width="26" height="20" rx="2.5"/><rect x="18" y="21" width="14" height="4" ${dot}/><rect x="22" y="29" width="14" height="4" ${dot}/>`,
  coins: '<ellipse cx="27" cy="20" rx="9" ry="3.5"/><path d="M18 20v7c0 2 4 3.5 9 3.5s9-1.5 9-3.5v-7M18 27v7c0 2 4 3.5 9 3.5s9-1.5 9-3.5v-7"/>',
  building: '<path d="M17 38V16h13v22M30 24h7v14M14 38h26M21 21h1.5m3 0H27m-6 5h1.5m3 0H27m-6 5h1.5m3 0H27m6.5-2H34m-.5 5H34"/>',
  rows: '<path d="M22 19h18M22 27h18M22 35h18"/><rect x="13" y="16.5" width="5" height="5" rx="1"/><path d="m13.5 27 1.7 1.7 2.8-3.2"/><rect x="13" y="32.5" width="5" height="5" rx="1"/>',
  container: '<rect x="12" y="20" width="30" height="15" rx="1.5"/><path d="M17 23.5v8m5-8v8m5-8v8m5-8v8m5-8v8"/>',
  checks: '<path d="M16 19l2 2 3.5-4M16 28l2 2 3.5-4M16 37l2 2 3.5-4M26 19.500h13M26 28.500h13M26 37.500h13"/>',
  assign: '<circle cx="24" cy="21" r="5"/><path d="M14 39c0-6 4.500-9.500 10-9.500 2 0 4 .5 5.500 1.500M33 38l2.500 2.500L41 34"/>',
  upload: '<path d="M27 33V16m0 0-6 6m6-6 6 6M15 32v5a3 3 0 0 0 3 3h18a3 3 0 0 0 3-3v-5"/>',
  daytime: '<path d="M37 24v-5a2 2 0 0 0-2-2H17a2 2 0 0 0-2 2v17a2 2 0 0 0 2 2h7M15 23h22M21 14v5M31 14v5"/><circle cx="34" cy="34" r="6.500"/><path d="M34 30.500V34l2.500 1.500"/>',
  router: '<rect x="14" y="27" width="26" height="11" rx="3"/><path d="M19 27l-3-11M35 27l3-11M20 32.500h.1M27 32.500h.1M34 32.500h.1"/>',
  tooth: '<path d="M27 18c-3-2.500-11-3-11 5 0 6 3 7 3.500 12 .3 3.500 3.500 4.500 4.500 1l1-4c.6-2 3.400-2 4 0l1 4c1 3.500 4.200 2.500 4.500-1 .5-5 3.500-6 3.500-12 0-8-8-7.500-11-5z"/>',
  pill: '<rect x="13" y="21" width="28" height="12" rx="6" transform="rotate(-40 27 27)"/><path d="m23 22.500 8 9.500"/>',
  levels: '<path d="M15 19h24M15 27h16M15 35h9"/><path opacity=".35" d="M31 27h8M24 35h15"/>',
  tax: '<path d="M19 15h11l6 6v18H19zM30 15v6h6M32 26l-9 9"/><circle cx="23.8" cy="27" r="1.6"/><circle cx="31.2" cy="34" r="1.6"/>',
  box: '<rect x="15" y="18" width="24" height="18" rx="3"/><path d="M27 23v8m-4-4h8"/>'
};
const BY_NAME: [RegExp, string][] = [[/date|calendar|day/i, 'calendar'], [/colou?r|swatch/i, 'color'], [/star|rat(e|ing)|score/i, 'star'], [/slid|range/i, 'slider'], [/switch|toggle(?!-?group)/i, 'switch'], [/check|consent|agree/i, 'check'],
  [/phone|tel\b/i, 'phone'], [/mail/i, 'mail'], [/money|price|currency|amount/i, 'money'], [/time|clock|hour|duration/i, 'clock'], [/sign/i, 'sign'], [/tag/i, 'tag'], [/file|upload|attach/i, 'file'], [/photo|camera|image/i, 'camera'],
  [/user|avatar|person|people/i, 'user'], [/map|place|location|address/i, 'pin'], [/search/i, 'search'], [/password|secret/i, 'lock'], [/url|link/i, 'link'], [/table|grid|matrix/i, 'table'], [/step|counter|quantity/i, 'stepper'],
  [/select|combo|drop|list|picker$/i, 'list'], [/group|segment|tabs|radio|button/i, 'buttons'], [/otp|pin|code/i, 'code'], [/text|input|note|editor/i, 'text'],
  [/alert|notice|toast|banner/i, 'bell'], [/badge|label/i, 'tag'], [/progress|meter/i, 'percent'], [/card|panel/i, 'notes']];
/** the drawing that fits the name best */
export const iconFor = (name: string) => BY_NAME.find(([re]) => re.test(name))?.[1] || 'box';

/** `icon` is a name from the list, or a drawing of the visitor's own (made by ownIcon) */
export const drawing = (icon: string) => (icon.startsWith('<') ? icon : ICONS[icon] || ICONS.box);

const SHAPES = ['g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon'];
const LOOK = /^(d|cx|cy|r|rx|ry|x|y|x1|x2|y1|y2|width|height|points|transform|fill|fill-rule|clip-rule|fill-opacity|stroke|stroke-width|stroke-linecap|stroke-linejoin|stroke-dasharray|opacity)$/;
/** An .svg file of the visitor's as a drawing: only its shapes, no scripts, styles or links. Null when there is no shape in it. */
export function ownIcon(text: string): string | null {
  const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
  if (root.localName !== 'svg') return null;
  const attrs = (el: Element, not: RegExp) => [...el.attributes].filter((a) => LOOK.test(a.name) && !not.test(a.name) && !/url\(|javascript:/i.test(a.value))
    .map((a) => ` ${a.name}="${a.value.replace(/\s+/g, ' ').trim().replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"`).join('');
  const shape = (el: Element): string => {
    if (!SHAPES.includes(el.localName)) return '';
    const inside = [...el.children].map(shape).join('');
    return el.localName === 'g' && !inside ? '' : `<${el.localName}${attrs(el, /^$/)}${inside ? `>${inside}</${el.localName}>` : '/>'}`;
  };
  const inside = [...root.children].map(shape).join('');
  if (!inside) return null;
  const size = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number) || [0, 0, parseFloat(root.getAttribute('width') || '24'), parseFloat(root.getAttribute('height') || '24')];
  if (size.length !== 4 || size.some((n) => !isFinite(n)) || size[2] <= 0 || size[3] <= 0) return null;
  // a file without a color of its own is black areas; one with strokes keeps its lines
  const paint = attrs(root, /^(x|y|width|height|transform)$/) || ' fill="currentColor" stroke="none"';
  return `<svg x="14" y="14" width="26" height="26" viewBox="${size.join(' ')}"${paint}>${inside}</svg>`;
}
