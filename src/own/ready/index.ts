/**
 * Fields that Form.js does not have, ready to take: plain React and CSS, no package and no Tailwind.
 * Each one is a folder here, and it is given to the visitor exactly as it stands.
 */
import type { Choice } from '../write';

export interface Ready {
  /** the folder, and the type in the form's JSON */
  name: string; label: string; icon: string; say: string; group: Group;
  /** the first options, for components that take a list of them */
  options?: string[];
  /** what the picture in the gallery shows; the field itself starts empty */
  demo: unknown;
}
/** what nearly every form asks for, and what one trade needs */
export const EVERY = ['Choose', 'Text', 'Numbers', 'Dates', 'People', 'Files', 'Decide and sign', 'Rate'] as const;
export const TRADES = ['Bank', 'Insurance', 'Telecom', 'Health', 'On site', 'Staff', 'Buying and selling'] as const;
export const GROUPS = [...EVERY, ...TRADES] as const;
export type Group = (typeof GROUPS)[number];
const as = (group: Group, list: [name: string, label: string, icon: string, say: string, demo: unknown, options?: string[]][]): Ready[] => list.map(([name, label, icon, say, demo, options]) => ({ name, label, icon, say, group, demo, options }));

const drawn = (width: number, height: number, inside: string) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${inside}</svg>`);
/** drawn stand-ins for photos: a wall socket with a loose cable or a repaired one, and the two sides of a card */
const wall = (broken: boolean, notes = false) => drawn(640, 400, `<rect width="640" height="400" fill="#d9d4c7"/><path fill="#c9c2b2" d="M0 330h640v70H0z"/><rect x="230" y="120" width="150" height="150" rx="16" fill="#f8f7f3" stroke="#bdb6a6" stroke-width="4"/><circle cx="305" cy="195" r="46" fill="#ece9e0" stroke="#bdb6a6" stroke-width="4"/><circle cx="289" cy="195" r="6" fill="#4b4b4b"/><circle cx="321" cy="195" r="6" fill="#4b4b4b"/>${broken ? '<path fill="none" stroke="#3b3f46" stroke-width="11" stroke-linecap="round" d="M340 262c10 60 50 74 110 70s120-24 190-20"/>' : '<path fill="#f1eee6" stroke="#bdb6a6" stroke-width="4" d="M292 270h26v62h322v24H292z"/>'}${notes ? '<g fill="none" stroke="#e5484d" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="345" cy="274" rx="52" ry="38"/><path d="M500 180 402 250m6-26-6 26 27-2"/></g><text x="440" y="164" font-family="sans-serif" font-size="32" font-weight="600" fill="#e5484d" stroke="#fff" stroke-width="6" paint-order="stroke">Loose cable</text>' : ''}`);
const card = (lines: string[], covered = false) => drawn(480, 303, `<rect width="480" height="303" fill="#cfe3da"/><rect y="0" width="480" height="70" fill="#2f6f5b"/><g font-family="sans-serif" fill="#16302a">${lines.map((l, i) => `<text x="36" y="${[46, 150, 200][i]}" font-size="${i ? 26 : 28}" font-weight="600"${i ? '' : ' fill="#fff"'}>${l}</text>`).join('')}</g><path d="M36 240h180M36 262h120" stroke="#8fb5a6" stroke-width="8"/>${covered ? '<rect x="26" y="172" width="230" height="40" fill="#16181d"/>' : ''}`);
/** somebody's name, written by hand */
const SIGNED = drawn(640, 200, '<path fill="none" stroke="#1b2a4a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M92 138c30-22 74-92 82-92s-16 86-10 88 10-28 32-32 14 30 26 28 18-34 28-32-6 30 6 32 22-50 38-84c-14 40-26 84-16 86s18-28 34-28 6 26 20 26 14-26 28-26-2 26 12 26 26-22 34-30M150 104c14-2 30-4 44-4M118 164c90-18 230-22 352-10"/>');

export const READY: Ready[] = [
  ...as('Choose', [
    ['search-select', 'List with search', 'search', 'Type to find one of many.', 'lis', ['ams: Amsterdam - Netherlands', 'ber: Berlin - Germany', 'cph: Copenhagen - Denmark', 'dub: Dublin - Ireland', 'hel: Helsinki - Finland', 'lis: Lisbon - Portugal', 'mad: Madrid - Spain', 'osl: Oslo - Norway', 'prg: Prague - Czechia', 'vie: Vienna - Austria']],
    ['multi-select', 'Several from a list', 'checks', 'What is chosen stands in the box.', ['sales', 'support'], ['Sales', 'Support', 'Finance', 'Legal', 'Warehouse', 'Marketing', 'Field service']],
    ['step-select', 'Step by step', 'steps', 'A category, then what is in it.', 'hardware/printer', ['hardware/laptop: Hardware / Laptop', 'hardware/printer: Hardware / Printer', 'software/mail: Software / Mail', 'software/browser: Software / Browser']],
    ['yes-no', 'Yes or no', 'yesno', 'Knows “not answered yet”, unlike a checkbox.', true],
    ['on-off-switch', 'Switch', 'switch', 'On or off.', true],
    ['button-choice', 'Button choice', 'buttons', 'One of a few options, all in sight.', 'medium', ['Small', 'Medium', 'Large']],
    ['choice-cards', 'Choice cards', 'cards', 'Options with a second line.', 'express', ['standard: Standard - in 3 to 5 days', 'express: Express - tomorrow before noon']],
    ['chip-choice', 'Chips', 'chips', 'Several options, with a limit if you want one.', ['email', 'phone'], ['Email', 'Phone', 'Letter', 'Visit']],
    ['ranking-list', 'Ranking', 'ranking', 'Put the options in order.', ['quality', 'speed', 'price'], ['Price', 'Quality', 'Speed']],
    ['two-lists', 'Two lists', 'lists', 'Move options from one list to the other.', ['sales'], ['Support', 'Sales', 'Finance', 'Legal']],
    ['reason-input', 'Reason', 'question', 'From a list; “Other” asks for the reader’s own words.', { reason: 'other', text: 'Moved abroad' }, ['price: Too expensive', 'service: Not happy with the service', 'other: Other']],
    ['row-picker', 'Rows with a sum', 'rows', 'Tick the rows that count.', ['r2', 'r3'], ['r1: 12 Dec | Book shop | 24.90', 'r2: 14 Dec | Online order | 129.00', 'r3: 14 Dec | Online order | 129.00']]
  ]),
  ...as('Text', [
    ['phone-input', 'Phone number', 'phone', 'With the country code.', '+4917012345'],
    ['repeat-input', 'Type it twice', 'twice', 'Asks again and compares.', 'alex@example.org'],
    ['code-boxes', 'Code', 'code', 'For a code from a message. Pasting works.', '4021'],
    ['masked-input', 'Fixed shape', 'mask', 'Writes the dashes by itself, such as AB-1234-56.', 'AB-1234-56'],
    ['counted-text', 'Text with a counter', 'counter', 'Says how many characters are left.', 'Please call before noon.'],
    ['suggest-input', 'Text with suggestions', 'suggest', 'Free text, with the usual answers to pick from.', 'Water damage', ['Water damage', 'Fire', 'Theft', 'Storm']],
    ['quick-text', 'Ready sentences', 'bolt', 'Buttons put them in where the cursor is.', 'We received your documents. One page is missing:', ['We received your documents.', 'One page is missing:', 'Thank you for your patience.']],
    ['markdown-input', 'Formatted text', 'format', 'Bold, italic, lists and links, kept as Markdown.', 'Bring **two copies**\n- signed\n- dated'],
    ['tag-input', 'Tags', 'tag', 'The reader’s own words.', ['urgent', 'new customer']],
    ['key-values', 'Names and values', 'pairs', 'Rows for what a form cannot know before.', { color: 'gray', length: '2 m' }],
    ['link-input', 'Web address', 'link', 'Checked, with https added when it is missing.', 'https://example.org/offer']
  ]),
  ...as('Numbers', [
    ['money-input', 'Amount of money', 'money', 'With its currency. The value is a plain number.', 1250],
    ['line-items', 'Items and prices', 'receipt', 'Rows with amount and price, and their sum.', [{ text: 'Office chair', amount: 2, price: 180 }, { text: 'Desk lamp', amount: 1, price: 35 }]],
    ['number-slider', 'Slider', 'slider', 'A number, in sight while you move it.', 65],
    ['range-slider', 'Range slider', 'range', 'A lowest and a highest number.', [20, 70]],
    ['number-stepper', 'Stepper', 'stepper', 'Minus and plus for small amounts.', 2],
    ['amount-unit', 'Amount with unit', 'unit', 'A number and its unit, such as 12.5 kg.', { amount: 12.5, unit: 'kg' }, ['kg', 'm', 'l: liters', 'pcs: pieces']],
    ['percent-input', 'Percent', 'percent', '6.5 or 6,5, kept as a number.', 6.5],
    ['duration-input', 'Duration', 'clock', 'Hours and minutes, kept as minutes.', 90]
  ]),
  ...as('Dates', [
    ['date-time', 'Day and time', 'daytime', 'Both together, with shortcuts such as tomorrow at 9, or yesterday for what happened.', new Date(Date.now() + 864e5).toISOString().slice(0, 10) + 'T09:00'],
    ['month-calendar', 'Calendar', 'calendar', 'A month that is always in sight.', '2026-12-24'],
    ['date-range', 'From and to', 'dates', 'Two dates, and the days between them.', { from: '2026-12-24', to: '2026-12-28' }],
    ['due-date', 'Due date', 'due', 'Tomorrow, in a week, or any day.', ''],
    ['birth-date', 'Date of birth', 'cake', 'Day, month and year, quick to type.', '1990-05-17'],
    ['time-slots', 'Time slots', 'slots', 'Appointments to press. Taken ones are locked.', '09:30'],
    ['month-picker', 'Month', 'month', 'A month without a day.', '2026-12'],
    ['weekday-picker', 'Weekdays', 'week', 'Any days of the week.', ['monday', 'wednesday', 'friday']]
  ]),
  ...as('People', [
    ['person-name', 'Name', 'user', 'Given name and family name, no rule about letters.', { given: 'Edda', family: 'Linden' }],
    ['address-fields', 'Address', 'home', 'One value, and the browser can fill it in.', { street: '12 Garden Street', more: '', postcode: '10115', city: 'Northfield', country: 'Germany' }],
    ['country-select', 'Country', 'globe', 'Type to find it. The value is the two letters.', 'NL'],
    ['contact-person', 'Contact person', 'mail', 'Name, role, phone and email.', { name: 'Timo Farrow', role: 'Site manager', phone: '+49 30 0000000', email: 'timo@example.org' }],
    ['people-list', 'List of people', 'users', 'Who else is part of it, one row each.', [{ name: 'Pia Linden', born: '2015-03-02', relation: 'child' }], ['partner: Partner', 'child: Child', 'parent: Parent', 'other: Other']],
    ['user-picker', 'Person', 'assign', 'Who takes it over, with a face for each.', 'mira', ['mira: Mira Klein - Claims', 'jonas: Jonas Berg - Claims', 'ada: Ada Moreau - Finance', 'leo: Leo Fenn - Support', 'nina: Nina Holm - Legal', 'omar: Omar Haddad - Support']]
  ]),
  ...as('Files', [
    ['file-upload', 'File upload', 'upload', 'Drop files and see how far they are. With an address of yours the form keeps only a reference, without one the small file itself.', [{ name: 'Contract.pdf', size: 182000, type: 'application/pdf', ref: 'file-1' }, { name: 'Socket.svg', size: 23400, type: 'image/svg+xml', ref: wall(true) }]],
    ['photo-input', 'Photo', 'camera', 'Made small before it is kept.', wall(true)],
    ['photo-list', 'Photos with a line each', 'photos', 'A few photos, each with a text.', [{ photo: wall(true), note: 'Loose cable at the socket' }]],
    ['photo-crop', 'Cut a photo', 'crop', 'Pull the corners, turn it, keep only that part.', wall(true)]
  ]),
  ...as('Decide and sign', [
    ['signature-pad', 'Signature', 'sign', 'Drawn or typed, kept as a picture.', SIGNED],
    ['decision-buttons', 'Decision', 'decide', 'Approve, send back or reject, with a reason where one is needed.', { decision: 'reject', reason: 'The second quote is missing.' }, ['approve: Approve', 'back: Send back', 'reject: Reject']],
    ['yes-details', 'Yes, with details', 'yesno', 'A text opens for the answer that needs one.', { answer: true, details: 'One claim in 2024, water damage.' }],
    ['consent-choices', 'Consents', 'shield', 'A yes or no for each line, and when.', { answers: { terms: true, offers: false }, at: '2026-12-23T10:15:00.000Z' }, ['terms: I accept the terms', 'offers: Send me offers by email']],
    ['read-and-agree', 'Read and agree', 'document', 'Can be ticked after reading to the end.', false],
    ['case-notes', 'Notes with dates', 'notes', 'Earlier notes stay as they are.', [{ at: '2026-12-21T09:40:00.000Z', text: 'Called the customer, no answer.' }, { at: '2026-12-23T14:05:00.000Z', text: 'Document received.' }]]
  ]),
  ...as('Rate', [
    ['star-rating', 'Star rating', 'star', 'A number of stars.', 4],
    ['mood-scale', 'Mood', 'mood', 'Five faces, from bad to great.', 4],
    ['score-scale', 'Score', 'gauge', 'One number from 0 to 10.', 8],
    ['question-table', 'Question table', 'table', 'The same answers for several questions.', { Delivery: 'Good', Price: 'Fair' }]
  ]),
  ...as('Bank', [
    ['loan-terms', 'Loan', 'coins', 'How much, how long, and the payment per month.', { amount: 12000, months: 48, rate: 6.5, payment: 284.58 }],
    ['owner-shares', 'Owners and shares', 'building', 'Who owns how much of a company.', [{ name: 'Edda Linden', share: 60 }, { name: 'Timo Farrow', share: 30 }]],
    ['iban-input', 'IBAN', 'bank', 'Checks the check digits while you type.', 'DE89370400440532013000'],
    ['bic-input', 'BIC', 'bank', 'The code of a bank.', 'ABCDDEFF'],
    ['creditor-reference', 'Payment reference', 'receipt', 'Starts with RF and checks itself.', 'RF18539007547034'],
    ['amount-per', 'Amount per period', 'money', 'Per week, month or year, and kept per year too.', { amount: 3200, per: 'month', yearly: 38400 }],
    ['share-out', 'Share out 100 %', 'pie', 'Says what is left to share.', { rent: 50, food: 30 }, ['Rent', 'Food', 'Other']],
    ['value-change', 'Old and new value', 'change', 'Says the difference, with a limit if you want one.', 7500],
    ['risk-matrix', 'Risk matrix', 'matrix', 'How likely, how bad, and the score.', { likelihood: 2, impact: 4, score: 8 }],
    ['tax-residences', 'Where tax is paid', 'tax', 'Each country with its number, or why there is none.', [{ country: 'NL', number: '', reason: 'Applied for in December' }]],
    ['id-document', 'Identity document', 'idcard', 'Kind, number, country, and whether it is still valid.', { kind: 'passport', number: 'X1234567', country: 'NL', expires: '2031-04-30' }, ['passport: Passport', 'id-card: Identity card', 'license: Driver’s license']],
    ['two-sides', 'Front and back', 'sides', 'Two photos of one card or paper.', { front: card(['Library card', 'Edda Linden', 'No. 004 217']), back: card(['If found', 'Please bring it back', 'to any branch']) }]
  ]),
  ...as('Insurance', [
    ['car-damage', 'Damage on a car', 'car', 'For a claim or a rental: press the part, say how bad it is.', [{ part: 'left-front-door', damage: 'dent', note: 'Hit by a shopping cart' }, { part: 'front-bumper', damage: 'scratch', note: '' }, { part: 'left-rear-fender', damage: 'broken', note: '' }], ['Scratch', 'Dent', 'Broken', 'Lost']],
    ['cover-picker', 'Insurance cover', 'shield', 'The covers side by side: what is in, what it costs.', { cover: 'Plus', price: 19 }],
    ['photo-notes', 'Photo with notes', 'camera', 'Take a photo, then draw and write on it.', wall(true, true)],
    ['photo-redact', 'Cover part of a photo', 'redact', 'The bars are painted in, so nobody can lift them.', card(['Library card', 'Edda Linden', 'No. 004 217'], true)],
    ['vin-input', 'Vehicle number', 'car', 'The 17 characters of a VIN.', '1M8GDM9AXKP042788']
  ]),
  ...as('Telecom', [
    ['plan-builder', 'Phone plan', 'mobile', 'Data, minutes and extras, with the price at once.', { data: '20 GB', minutes: '500', extras: ['Use it abroad'], price: 20 }],
    ['number-picker', 'New phone number', 'phone', 'Choose from the free ones, or look for digits you like.', '0301557777', ['0301234501: 030 123 4501', '0301557777: 030 155 7777', '0302121212: 030 212 1212', '0304480913: 030 448 0913', '0305550042: 030 555 0042', '0306719280: 030 671 9280', '0307040607: 030 704 0607', '0308888123: 030 888 8123']],
    ['router-lights', 'Lights of a router', 'router', 'The customer sets them as they look at home, before anybody drives there.', { power: 'on', internet: 'red', wifi: 'on', phone: 'blinking' }, ['Power', 'Internet', 'Wifi', 'Phone']],
    ['visit-window', 'Visit window', 'van', 'A day and a part of the day.', { date: '', part: 'morning' }, ['morning: 8 to 12', 'afternoon: 12 to 16', 'evening: 16 to 20']],
    ['bulk-values', 'Many values at once', 'paste', 'Paste a list. It is cleaned and counted.', ['0301234001', '0301234002', '0301234003']],
    ['iccid-input', 'SIM card number', 'sim', 'The long number on the card, with its check digit.', '8999000000000000013'],
    ['imei-input', 'Device number', 'mobile', 'The IMEI of a phone, with its check digit.', '490154203237518']
  ]),
  ...as('Health', [
    ['tooth-chart', 'Teeth', 'tooth', 'Choose what it is, then press the teeth. All 32, with FDI numbers.', { 16: 'filling', 24: 'crown', 36: 'pain', 48: 'missing' }, ['Filling', 'Crown', 'Pain', 'Missing']],
    ['outline-marks', 'Place on the body', 'body', 'Where it hurts. The same with a room, for damage at home.', [{ x: 0.285, y: 0.33, kind: 'pain', note: 'Since Monday' }, { x: 0.76, y: 0.72, kind: 'wound', note: '' }], ['Pain', 'Wound', 'Swelling', 'Rash']],
    ['dose-plan', 'Medicine plan', 'pill', 'How much, and at which time of the day.', [{ medicine: 'Example 20 mg', morning: 1, noon: 0, evening: 0.5, night: 0, meal: 'after' }]],
    ['body-measures', 'Height and weight', 'body', 'Kept in cm and kg, also from feet and pounds.', { heightCm: 178, weightKg: 74, bmi: 23.4 }]
  ]),
  ...as('On site', [
    ['inspection-list', 'Inspection list', 'clipboard', 'OK, fault or not here, with a note for a fault.', { brakes: { state: 'ok', note: '' }, lights: { state: 'fault', note: 'Left rear lamp is out.' } }, ['Brakes', 'Lights', 'Horn']],
    ['before-after', 'Before and after', 'split', 'With a line to pull between the two.', { before: wall(true), after: wall(false) }],
    ['measured-value', 'Measured value', 'needle', 'Marked when it is out of the range.', { value: 3.9, ok: false }],
    ['meter-reading', 'Meter reading', 'meter', 'Held against the last one.', 48213],
    ['code-scan', 'Scan a code', 'scan', 'Barcode or QR code, by camera or typed.', '9521234543213'],
    ['place-input', 'Place', 'pin', 'Where the reader is, if they allow it.', { lat: 48.20849, lng: 16.37208 }],
    ['stamp-time', 'Time stamp', 'stamp', 'One press: “I have arrived”.', '2026-12-23T08:42:10+01:00'],
    ['work-timer', 'Work timer', 'stopwatch', 'Start, stop, and correct it.', { minutes: 47, started: '2026-12-23T09:10:00.000Z', stopped: '2026-12-23T09:57:00.000Z' }],
    ['container-number', 'Container number', 'container', 'Four letters and seven digits.', 'CSQU3054383']
  ]),
  ...as('Staff', [
    ['job-history', 'Earlier jobs', 'timeline', 'Drawn on a line of time, so gaps are easy to see.', [{ place: 'North Supply', role: 'Assistant', from: '2016-09', to: '2019-03' }, { place: 'Blue Office', role: 'Team lead', from: '2019-11', to: null }]],
    ['skill-levels', 'Skills', 'levels', 'How well somebody knows each one.', { excel: 4, english: 5, sql: 2 }, ['excel: Spreadsheets', 'english: English', 'sql: SQL', 'driving: Driver’s license']],
    ['leave-days', 'Leave days', 'sun', 'Two dates, half days, and the working days counted.', { from: '2026-12-28', to: '2026-12-31', halfFirst: false, halfLast: true, days: 3.5 }],
    ['week-hours', 'Hours of a week', 'hours', 'A box for each day, and the sum.', { monday: 8, tuesday: 7.5, wednesday: 8 }],
    ['period-input', 'From month to month', 'timeline', 'With “until now”, for jobs and contracts.', { from: '2021-03', to: null }],
    ['mileage-claim', 'Distance claim', 'road', 'A distance times the rate.', { distance: 71, back: true, rate: 0.3, amount: 42.6 }]
  ]),
  ...as('Buying and selling', [
    ['quote-compare', 'Compare quotes', 'compare', 'Asks why when it is not the lowest one.', { quotes: [{ supplier: 'North Supply', amount: 4200 }, { supplier: 'Blue Office', amount: 3900 }], chosen: 'North Supply', reason: 'Delivers four weeks earlier.' }],
    ['weighted-score', 'Weighted score', 'balance', 'Points for each line, counted with its weight.', { scores: { price: 4, quality: 5, delivery: 3 }, total: 4.2 }, ['price: Price - 40', 'quality: Quality - 40', 'delivery: Delivery - 20']],
    ['item-amounts', 'Items and amounts', 'cart', 'How many of each.', { coffee: 2, water: 1 }, ['Coffee', 'Tea', 'Water']],
    ['seat-picker', 'Seats', 'seat', 'Seats of a room. Taken ones stay gray.', ['B4', 'B5']],
    ['opening-hours', 'Opening hours', 'shop', 'A row for each day.', { monday: { from: '09:00', to: '17:00' }, tuesday: { from: '09:00', to: '13:00' } }],
    ['color-swatches', 'Color swatches', 'color', 'One of your colors.', '#30a46c'],
    ['size-input', 'Size', 'ruler', 'Width and height, with depth if you want it.', { width: 60, height: 40 }],
    ['vat-number', 'VAT number', 'percent', 'The shape for each country of the EU, and the UK.', 'DE123456789'],
    ['gtin-input', 'Product number', 'barcode', 'The number under a barcode.', '9521234543213']
  ])
];
/** what the gallery starts with */
export const FIRST = ['car-damage', 'signature-pad', 'file-upload', 'loan-terms', 'search-select', 'photo-notes', 'plan-builder', 'decision-buttons', 'job-history', 'tooth-chart', 'router-lights', 'iban-input'];
export const isReady = (name: string) => READY.some((r) => r.name === name);

const SOURCE = import.meta.glob('./*/*', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;
/** the two files of one component, as they stand in this folder */
export async function readyFiles(name: string): Promise<{ name: string; text: string }[]> {
  const paths = Object.keys(SOURCE).filter((p) => p.startsWith(`./${name}/`)).sort((a) => (a.endsWith('.css') ? 1 : -1));
  return Promise.all(paths.map(async (p) => ({ name: p.split('/').pop()!, text: await SOURCE[p]() })));
}
const CODE = import.meta.glob('./*/*.tsx') as Record<string, () => Promise<Record<string, any>>>;
/** the component itself, to show it running */
export async function readyComponent(name: string): Promise<any> {
  const at = Object.keys(CODE).find((p) => p.startsWith(`./${name}/`))!;
  return Object.values(await CODE[at]())[0];
}
export const readyChoice = (r: Ready, settings: string[]): Choice => ({ type: r.name, label: r.label, icon: r.icon, settings, options: r.options });
