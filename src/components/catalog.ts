// The component catalogue: what each Field Guide component is, where it came from, and the
// variants a reader can try on its page. Every variant is a small schema with neutral names.
import { SAMPLE_PICTURE } from './samplePicture';

export type Variant = {
  id: string;
  title: string;
  /** What to do, one or two short sentences. */
  try: string;
  /** The key of the field the Properties Panel shows. */
  focus: string;
  schema: any;
  data?: Record<string, unknown>;
};

export type SourceFile = { name: string; path: string };

/** The source text of a component file, loaded on demand (kept out of the catalog chunk,
 *  which the site search also loads). */
const RAW = import.meta.glob('../formjs/fields/*.ts', { query: '?raw', import: 'default' }) as Record<string, () => Promise<string>>;
export const loadSource = (f: SourceFile) => (RAW[`../formjs/fields/${f.name}`]?.() ?? Promise.resolve(''));

export type ComponentEntry = {
  slug: string;
  title: string;
  type: string;
  kind: 'New type' | 'Override';
  letter: string;
  summary: string;
  adds: string[];
  changes: string[];
  usesApi?: boolean;
  usesUpload?: boolean;
  files: SourceFile[];
  /** Original files, as in the reference docs. */
  source: string[];
  reading: { label: string; to: string }[];
  variants: Variant[];
};

const form = (id: string, components: any[]) => ({ type: 'default', id, schemaVersion: 18, components });
const file = (name: string): SourceFile => ({ name, path: `src/formjs/fields/${name}` });
const shared = [file('core.ts'), file('index.ts'), file('panel.ts')];

const CATEGORY = {
  type: 'select', key: 'category', label: 'Category',
  values: [{ label: 'Hardware', value: 'hardware' }, { label: 'Software', value: 'software' }, { label: 'Access', value: 'access' }]
};

export const COMPONENTS: ComponentEntry[] = [
  {
    slug: 'dropdown',
    title: 'Dropdown+',
    type: 'dropdown',
    kind: 'New type',
    letter: 'D+',
    summary: 'One combobox for three option sources: a static list, a FEEL expression or an API. Search, several values, cascading parents, paging and a large-list picker.',
    adds: [
      'Static options with option rules: show some options only while a FEEL condition is true.',
      'Options from a FEEL expression that returns a list.',
      'API options searched and paged on the server, filtered by parent fields (cascading).',
      'A large-list picker in a dialog, for lists of hundreds of items.',
      'Keyboard: arrows, Enter, Escape and Backspace (removes the last value).'
    ],
    changes: [
      'One Preact control instead of five React components.',
      'The value of an API option is its id, not its label.',
      'Search and placeholder work in every variant.',
      'A read-only field still loads the labels of its stored ids.',
      'An answer that arrives after a newer request is dropped (the log marks it "stale").'
    ],
    usesApi: true,
    files: [file('dropdown.ts'), file('optionRules.ts'), file('mockApi.ts'), ...shared],
    source: ['fieldTypes/dropdown/render/DropdownFieldRenderer.js', 'fieldTypes/dropdown/propertiesPanel/', 'components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx', 'components/FormApiSingleSelectDropdown/FormApiSingleSelectDropdown.tsx', 'utils/conditionalRules.js'],
    reading: [
      { label: 'A13 · The conditional options algorithm', to: '/articles/13-conditional-options-algorithm' },
      { label: 'A14 · A searchable select', to: '/articles/14-searchable-select' },
      { label: 'A12 · Cascading configuration UI', to: '/articles/12-cascading-configuration-ui' },
      { label: 'Reference · Components', to: '/docs/reference/components' }
    ],
    variants: [
      {
        id: 'static-rules', title: 'Static list, option rules', focus: 'team',
        try: 'Change Category: the Team options change. Open "Option rules" in the Properties Panel and edit a rule.',
        schema: form('dropdown_rules', [CATEGORY, {
          type: 'dropdown', key: 'team', label: 'Team',
          dropdown_config: {
            data_source: 'manual', is_searchable: true, priority_mode: true,
            static_values: [{ label: 'Field crew', value: 'field' }, { label: 'Service desk', value: 'desk' }, { label: 'Platform team', value: 'platform' }, { label: 'Access office', value: 'access' }],
            conditional_rules: [
              { condition: '=category = "hardware"', visible_options: ['field', 'desk'] },
              { condition: '=category = "software"', visible_options: ['platform', 'desk'] },
              { condition: '=category = "access"', visible_options: ['access'] }
            ]
          }
        }]),
        data: { category: 'hardware' }
      },
      {
        id: 'multi', title: 'Several values', focus: 'skills',
        try: 'Type to search, pick with Enter, remove a value with × or Backspace.',
        schema: form('dropdown_multi', [{
          type: 'dropdown', key: 'skills', label: 'Skills', description: 'Pick one or more.',
          dropdown_config: {
            data_source: 'manual', is_multi: true, is_searchable: true, placeholder: 'Search skills',
            static_values: ['Networking', 'Databases', 'Security', 'Cloud', 'Field work', 'Printing', 'Telephony', 'Identity'].map((l) => ({ label: l, value: l.toLowerCase().replace(/ /g, '_') }))
          }
        }]),
        data: { skills: ['security'] }
      },
      {
        id: 'feel', title: 'Options from FEEL', focus: 'owner',
        try: 'The options come from the expression in "Options expression". Edit it: e.g. add a filter [t.active].',
        schema: form('dropdown_feel', [{
          type: 'dropdown', key: 'owner', label: 'Owner team',
          dropdown_config: { data_source: 'binding_value', binding_expression: '=for t in teams[active] return {label: t.name, value: t.id}' }
        }]),
        data: { teams: [{ id: 't1', name: 'Service desk', active: true }, { id: 't2', name: 'Field crew', active: true }, { id: 't3', name: 'Old team', active: false }] }
      },
      {
        id: 'api', title: 'Mock API, server search', focus: 'team',
        try: 'Open the list: the request shows in the API log below. Type to search on the server. Set "Fail next" and open it again.',
        schema: form('dropdown_api', [{ type: 'dropdown', key: 'team', label: 'Team', dropdown_config: { data_source: 'api', api_endpoint: '/teams', placeholder: 'Search teams' } }])
      },
      {
        id: 'cascade', title: 'Cascading: region, site, asset', focus: 'site',
        try: 'Choose a region, then a site: the site list is filtered by the region. Change the region: the site and asset are cleared.',
        schema: form('dropdown_cascade', [
          { type: 'dropdown', key: 'region', label: 'Region', dropdown_config: { data_source: 'api', api_endpoint: '/regions', is_searchable: false } },
          { type: 'dropdown', key: 'site', label: 'Site', dropdown_config: { data_source: 'api', api_endpoint: '/sites', filter_options: [{ fieldKey: 'region', filterKey: 'region' }] } },
          { type: 'dropdown', key: 'asset', label: 'Asset', dropdown_config: { data_source: 'api', api_endpoint: '/assets', filter_options: [{ fieldKey: 'site', filterKey: 'site' }] } }
        ])
      },
      {
        id: 'large', title: 'Large list picker', focus: 'assets',
        try: 'Open the dialog: 480 assets, 25 per page. Scroll to load more, search, pick several, then Done.',
        schema: form('dropdown_large', [{
          type: 'dropdown', key: 'assets', label: 'Assets',
          dropdown_config: { data_source: 'api', api_endpoint: '/assets', is_multi: true, is_mega_dropdown: true }
        }])
      },
      {
        id: 'readonly', title: 'Read-only, stored ids', focus: 'site',
        try: 'The data holds ids only. The field asks the API for their labels once (see the log), even though it is read-only.',
        schema: form('dropdown_readonly', [
          { type: 'dropdown', key: 'site', label: 'Site', readonly: true, dropdown_config: { data_source: 'api', api_endpoint: '/sites' } },
          { type: 'dropdown', key: 'assets', label: 'Assets', readonly: true, dropdown_config: { data_source: 'api', api_endpoint: '/assets', is_multi: true } }
        ]),
        data: { site: 'north-02', assets: ['AS-0007', 'AS-0012'] }
      }
    ]
  },
  {
    slug: 'datetime',
    title: 'Date & time',
    type: 'datetime',
    kind: 'Override',
    letter: 'DT',
    summary: 'The built-in date and time field with the browser\'s own pickers and fixed stored formats that FEEL can compare.',
    adds: [
      'Stored values: "YYYY-MM-DD", "HH:mm:ss" and "YYYY-MM-DD HH:mm:ss".',
      'Values written by the built-in field ("HH:mm", "YYYY-MM-DDTHH:mm") are read too.',
      'Works with the "Validation rules" list of Form Logics (FEEL dates and times).'
    ],
    changes: [
      '"Required" is read from validate.required (the source read a key the panel never writes).',
      'A neutral picker: the browser\'s date, time and date-time inputs.',
      'The built-in panel entries (subtype, labels, "disallow past dates") keep working.'
    ],
    files: [file('datetime.ts'), ...shared],
    source: ['fieldTypes/DateTime/render/DateTimeFieldRenderer.js', 'components/DateTime/DateTime.tsx', 'extention/Validation/DateTimeValidationPropertiesProvider.js'],
    reading: [
      { label: 'A17 · Replacing datetime', to: '/articles/17-replacing-datetime' },
      { label: 'Reference · FEEL context', to: '/docs/reference/feel-context' },
      { label: 'Reference · Validation', to: '/docs/reference/validation' }
    ],
    variants: [
      {
        id: 'formats', title: 'Three subtypes', focus: 'visit_at',
        try: 'Pick a date, a time and a date-time, then look at the Data tab: three fixed formats.',
        schema: form('datetime_formats', [
          { type: 'datetime', key: 'visit_day', label: 'Visit day', subtype: 'date', dateLabel: 'Visit day', validate: { required: true } },
          { type: 'datetime', key: 'visit_time', label: 'Visit time', subtype: 'time', timeLabel: 'Visit time' },
          { type: 'datetime', key: 'visit_at', label: 'Visit at', subtype: 'datetime', dateLabel: 'Visit at' }
        ])
      },
      {
        id: 'rules', title: 'Validation rules in FEEL', focus: 'due',
        try: 'Pick a date before today and press Submit: the rule message shows. The rule is in "Validation rules".',
        schema: form('datetime_rules', [
          { type: 'datetime', key: 'due', label: 'Due date', subtype: 'date', dateLabel: 'Due date', validation_rules: [{ expression: '=value >= today()', message: 'The due date cannot be in the past.' }] }
        ])
      },
      {
        id: 'legacy', title: 'Values in the built-in format', focus: 'started',
        try: 'The data was written by the built-in field ("2026-03-14T09:30"). The field reads it and stores the fixed format on the next change.',
        schema: form('datetime_legacy', [
          { type: 'datetime', key: 'started', label: 'Started', subtype: 'datetime', dateLabel: 'Started' },
          { type: 'datetime', key: 'shift', label: 'Shift starts', subtype: 'time', timeLabel: 'Shift starts' }
        ]),
        data: { started: '2026-03-14T09:30', shift: '07:45' }
      }
    ]
  },
  {
    slug: 'radio-checklist',
    title: 'Radio and checklist with option rules',
    type: 'radio · checklist',
    kind: 'Override',
    letter: 'R',
    summary: 'The built-in radio group and checklist, with options that depend on other answers. The built-in still renders, validates and submits.',
    adds: [
      'Option rules: a FEEL condition and the options it shows.',
      '"First matching rule wins" (priority) or every true rule (merge).',
      'When rules exist and none matches, no option shows, with a short note.'
    ],
    changes: [
      'Same rules and same "no match" behaviour as Dropdown+ (one shared function).',
      'Priority mode is really applied (the source stored it but always merged).',
      'The built-in is rendered as a child component, so its hooks keep their own slots.'
    ],
    files: [file('choice.ts'), file('optionRules.ts'), ...shared],
    source: ['fieldTypes/radio/render/index.js', 'fieldTypes/checklist/render/index.js', 'utils/conditionalRules.js'],
    reading: [
      { label: 'A13 · The conditional options algorithm', to: '/articles/13-conditional-options-algorithm' },
      { label: 'A02 · A custom field in four layers', to: '/articles/02-custom-field-four-layers' }
    ],
    variants: [
      {
        id: 'radio', title: 'Radio, first rule wins', focus: 'urgency',
        try: 'Change Category. "Access" has no rule, so no option shows: add a last rule with the condition =true for a default.',
        schema: form('radio_rules', [CATEGORY, {
          type: 'radio', key: 'urgency', label: 'Urgency',
          values: [{ label: 'Low', value: 'low' }, { label: 'Normal', value: 'normal' }, { label: 'High', value: 'high' }, { label: 'Outage', value: 'outage' }],
          radio_config: {
            priority_mode: true,
            conditional_rules: [
              { condition: '=category = "hardware"', visible_options: ['normal', 'high', 'outage'] },
              { condition: '=category = "software"', visible_options: ['low', 'normal', 'high'] }
            ]
          }
        }]),
        data: { category: 'hardware' }
      },
      {
        id: 'checklist', title: 'Checklist, rules merged', focus: 'checks',
        try: 'Tick "Remote" and "Hardware": the options of both rules show together. Turn "First matching rule wins" on to see the difference.',
        schema: form('checklist_merge', [
          { type: 'checkbox', key: 'remote', label: 'Remote' },
          { type: 'checkbox', key: 'hardware', label: 'Hardware' },
          {
            type: 'checklist', key: 'checks', label: 'Checks done',
            values: [{ label: 'Called the user', value: 'call' }, { label: 'Remote session', value: 'session' }, { label: 'Replaced a part', value: 'part' }, { label: 'Photo taken', value: 'photo' }],
            checklist_config: {
              priority_mode: false,
              conditional_rules: [
                { condition: '=true', visible_options: ['call'] },
                { condition: '=remote', visible_options: ['session'] },
                { condition: '=hardware', visible_options: ['part', 'photo'] }
              ]
            }
          }
        ]),
        data: { remote: true, hardware: false }
      }
    ]
  },
  {
    slug: 'dynamic-list',
    title: 'Dynamic list with limits',
    type: 'dynamiclist',
    kind: 'Override',
    letter: 'L',
    summary: 'The built-in repeating group with a minimum and a maximum number of rows.',
    adds: [
      '"Minimum rows" blocks Remove; "Maximum rows" blocks Add new.',
      'A small counter: rows, the minimum, and "maximum reached".'
    ],
    changes: [
      'No DOM is touched: the wrapper passes the field with allowAddRemove off to form-js\'s own row and footer renderers.',
      'Nested lists work without a guard (the source cancelled clicks in the capture phase).'
    ],
    files: [file('dynamicList.ts'), ...shared],
    source: ['fieldTypes/dynamicList/render/index.js'],
    reading: [{ label: 'Reference · Components', to: '/docs/reference/components' }],
    variants: [
      {
        id: 'limits', title: 'Two to four rows', focus: 'parts',
        try: 'Add rows until Add new disappears, then remove until Remove disappears. Change the limits under "Rows".',
        schema: form('list_limits', [{
          type: 'dynamiclist', path: 'parts', label: 'Parts used', isRepeating: true, allowAddRemove: true, defaultRepetitions: 2,
          minimumRepetitions: 2, maximumRepetitions: 4,
          components: [
            { type: 'textfield', key: 'name', label: 'Part' },
            { type: 'number', key: 'qty', label: 'Quantity' }
          ]
        }])
      },
      {
        id: 'nested', title: 'Nested lists', focus: 'visits',
        try: 'Each visit has its own list of notes, at most 2. The limits apply to each list on its own.',
        schema: form('list_nested', [{
          type: 'dynamiclist', path: 'visits', label: 'Visits', isRepeating: true, allowAddRemove: true, defaultRepetitions: 1, minimumRepetitions: 1, maximumRepetitions: 3,
          components: [
            { type: 'textfield', key: 'site', label: 'Site' },
            { type: 'dynamiclist', path: 'notes', label: 'Notes', isRepeating: true, allowAddRemove: true, defaultRepetitions: 1, minimumRepetitions: 0, maximumRepetitions: 2, components: [{ type: 'textfield', key: 'text', label: 'Note' }] }
          ]
        }])
      }
    ]
  },
  {
    slug: 'html',
    title: 'HTML from data',
    type: 'html',
    kind: 'Override',
    letter: 'H',
    summary: 'The built-in HTML view, with its content taken from the form data when the field has a key.',
    adds: ['Content from a data key: a notice or a summary the process prepares.'],
    changes: [
      'The built-in still renders it: templates are filled, values escaped and the result sanitised.',
      'The key is read, never submitted (the field stays not keyed for form-js).'
    ],
    files: [file('htmlField.ts'), ...shared],
    source: ['fieldTypes/html/render/index.js'],
    reading: [{ label: 'Reference · Components', to: '/docs/reference/components' }],
    variants: [
      {
        id: 'data', title: 'Content from data', focus: 'notice',
        try: 'The content comes from data.notice. Edit it in the Input tab of the Studio, or remove the key in "Content from data" to see the default content.',
        schema: form('html_data', [{ type: 'html', key: 'notice', content: '<p>No notice for this record.</p>' }]),
        data: { notice: '<h3>Planned work</h3><p>The site is closed on <b>Friday</b>. Book visits for next week.</p>' }
      },
      {
        id: 'sanitised', title: 'Unsafe content is cleaned', focus: 'notice',
        try: 'The data holds a script and an onerror handler. Neither runs: the built-in sanitiser removes them.',
        schema: form('html_safe', [{ type: 'html', key: 'notice', content: '' }]),
        data: { notice: '<p>Hello</p><img src="data:image/png;base64,AAAA" alt="" onerror="alert(1)"><script>alert(2)</script><p><a href="javascript:alert(3)">a link</a></p>' }
      }
    ]
  },
  {
    slug: 'table',
    title: 'Table+',
    type: 'datatable',
    kind: 'New type',
    letter: 'T+',
    summary: 'Rows from a FEEL expression or an API, with a FEEL row filter, search, paging and row selection. The value is the selection.',
    adds: [
      'Rows from FEEL (e.g. =visits) or from the API, searched and paged on the server.',
      'A row filter in FEEL with `row` in the context: =row.status != "closed".',
      'Selection of one or several rows: the ids are the field\'s value.',
      'Cascading: parent fields sent to the API as filters.'
    ],
    changes: [
      'A new keyed type instead of an override of the built-in table, which has no value.',
      'Row rules run in FEEL, not with new Function.',
      'A read-only table still loads its rows (the source fetched nothing while read-only).',
      'Errors are text, never innerHTML; one component for both sources.'
    ],
    usesApi: true,
    files: [file('datatable.ts'), file('mockApi.ts'), ...shared],
    source: ['fieldTypes/table/render/TableFieldRenderer.js', 'components/FormStaticTable/', 'components/FormApiTable/', 'components/FormMegaTable/'],
    reading: [
      { label: 'Reference · Components', to: '/docs/reference/components' },
      { label: 'Reference · FEEL context', to: '/docs/reference/feel-context' }
    ],
    variants: [
      {
        id: 'feel', title: 'Rows from FEEL, a row filter', focus: 'visits_done',
        try: 'Tick "Show closed visits": the row filter =show_closed or row.status != "closed" lets them in. Select rows: their ids are the value.',
        schema: form('table_feel', [
          { type: 'checkbox', key: 'show_closed', label: 'Show closed visits' },
          {
            type: 'datatable', key: 'visits_done', label: 'Visits',
            table_config: {
              data_source: 'expression', rows_expression: '=visits', row_filter: '=show_closed or row.status != "closed"',
              columns: [{ key: 'id', label: 'Visit' }, { key: 'site', label: 'Site' }, { key: 'status', label: 'Status' }, { key: 'hours', label: 'Hours' }],
              page_size: 4, searchable: true, select_mode: 'multi', id_key: 'id'
            }
          }
        ]),
        data: {
          show_closed: false,
          visits: [
            { id: 'V-101', site: 'North-01', status: 'open', hours: 2 }, { id: 'V-102', site: 'North-02', status: 'closed', hours: 1.5 },
            { id: 'V-103', site: 'South-04', status: 'open', hours: 4 }, { id: 'V-104', site: 'East-02', status: 'waiting', hours: 0 },
            { id: 'V-105', site: 'West-06', status: 'closed', hours: 3 }, { id: 'V-106', site: 'South-01', status: 'open', hours: 1 },
            { id: 'V-107', site: 'East-05', status: 'open', hours: 2.5 }
          ]
        }
      },
      {
        id: 'api', title: 'Mock API, server paging', focus: 'asset',
        try: 'Page through 480 assets: each page is one request (see the log). Search on the server. Pick one row.',
        schema: form('table_api', [{
          type: 'datatable', key: 'asset', label: 'Asset',
          table_config: { data_source: 'api', api_endpoint: '/assets', columns: [{ key: 'id', label: 'ID' }, { key: 'label', label: 'Asset' }, { key: 'site', label: 'Site' }], page_size: 6, select_mode: 'single' }
        }])
      },
      {
        id: 'cascade', title: 'Filtered by another field', focus: 'sites',
        try: 'Choose a region: the table asks for the sites of that region only.',
        schema: form('table_cascade', [
          { type: 'dropdown', key: 'region', label: 'Region', dropdown_config: { data_source: 'api', api_endpoint: '/regions', is_searchable: false } },
          {
            type: 'datatable', key: 'sites', label: 'Sites',
            table_config: { data_source: 'api', api_endpoint: '/sites', filter_options: [{ fieldKey: 'region', filterKey: 'region' }], columns: [{ key: 'label', label: 'Site' }, { key: 'floor', label: 'Floors' }], page_size: 6, select_mode: 'multi', searchable: false }
          }
        ])
      },
      {
        id: 'readonly', title: 'Read-only still loads', focus: 'asset',
        try: 'The field is read-only and its value is AS-0003. The rows load anyway, and the selected row is marked.',
        schema: form('table_readonly', [{
          type: 'datatable', key: 'asset', label: 'Asset', readonly: true,
          table_config: { data_source: 'api', api_endpoint: '/assets', columns: [{ key: 'id', label: 'ID' }, { key: 'label', label: 'Asset' }], page_size: 5, select_mode: 'single' }
        }]),
        data: { asset: 'AS-0003' }
      }
    ]
  },
  {
    slug: 'grid',
    title: 'Grid',
    type: 'gridfield',
    kind: 'New type',
    letter: 'G',
    summary: 'An editable grid: typed columns, add and remove rows, cell rules in FEEL, a totals row, and CSV import and export.',
    adds: [
      'Columns of type text, number, date or select, each with required, a pattern and a FEEL rule.',
      'Cell problems are marked in the grid and block Submit like any other field error.',
      'A totals row for number columns.',
      'CSV import (matched by header) and export, with a guard against formula injection.'
    ],
    changes: [
      'Rows are stored row by row (the source stored columns, plus an order key).',
      'New rows go to the bottom.',
      'Rules are FEEL with `value` and `row`, not JavaScript.',
      'One CSV helper; a cell that starts with = + - @ is exported with a leading quote. xlsx is left out.'
    ],
    files: [file('grid.ts'), ...shared],
    source: ['fieldTypes/gridField/render/Gridfield.js', 'extention/GridFieldValidation/GridFieldValidationEvaluator.js'],
    reading: [
      { label: 'Reference · Validation', to: '/docs/reference/validation' },
      { label: 'A16 · Excel import and export', to: '/articles/16-excel-import-export' }
    ],
    variants: [
      {
        id: 'rules', title: 'Work log with cell rules', focus: 'work_log',
        try: 'Row 2 has 14 hours: the rule =value <= 12 marks it. Press Submit: the grid blocks it. Fix the cell, add a row, watch the total.',
        schema: form('grid_rules', [{
          type: 'gridfield', key: 'work_log', label: 'Work log',
          grid_config: {
            min_rows: 1, max_rows: 8, totals: true, csv: true,
            columns: [
              { key: 'task', label: 'Task', type: 'text', required: true },
              { key: 'kind', label: 'Kind', type: 'select', options: 'Repair, Install, Check' },
              { key: 'day', label: 'Day', type: 'date' },
              { key: 'hours', label: 'Hours', type: 'number', rule: '=value <= 12', message: 'At most 12 hours a day' }
            ]
          }
        }]),
        data: { work_log: [{ task: 'Replace switch', kind: 'Repair', day: '2026-03-02', hours: 3 }, { task: 'Cabling', kind: 'Install', day: '2026-03-03', hours: 14 }] }
      },
      {
        id: 'csv', title: 'CSV in and out', focus: 'parts',
        try: 'Export the grid: the cell that starts with = is written with a leading quote, so a spreadsheet does not run it. Import the file back: the quote is removed.',
        schema: form('grid_csv', [{
          type: 'gridfield', key: 'parts', label: 'Parts',
          grid_config: { max_rows: 20, csv: true, columns: [{ key: 'part', label: 'Part', type: 'text', required: true }, { key: 'code', label: 'Code', type: 'text', pattern: '^[A-Z]{2}-\\d{3}$', message: 'Two capitals, a dash, three digits' }, { key: 'qty', label: 'Qty', type: 'number' }] }
        }]),
        data: { parts: [{ part: 'Patch cable', code: 'PC-010', qty: 12 }, { part: '=1+1', code: 'XX-001', qty: 1 }] }
      },
      {
        id: 'readonly', title: 'Read-only', focus: 'work_log',
        try: 'A read-only grid: no inputs to change, no Add or Remove, but Export still works.',
        schema: form('grid_readonly', [{
          type: 'gridfield', key: 'work_log', label: 'Work log', readonly: true,
          grid_config: { totals: true, csv: true, columns: [{ key: 'task', label: 'Task' }, { key: 'hours', label: 'Hours', type: 'number' }] }
        }]),
        data: { work_log: [{ task: 'Survey', hours: 2 }, { task: 'Report', hours: 1.5 }] }
      }
    ]
  },
  {
    slug: 'image-annotation',
    title: 'Image annotation',
    type: 'imageannotate',
    kind: 'New type',
    letter: '✎',
    summary: 'Mark up a picture with a pen, a highlighter, arrows, boxes, ellipses and text. The marks are data; the marked-up picture downloads as a PNG.',
    adds: [
      'Six tools, colours and sizes, undo and redo.',
      'Marks stored in image pixels as JSON: they fit the picture at any width, and the process can read them.',
      'A list of marks with Remove buttons, so the field works without a pointer too.',
      'The picture from a file or from FEEL (a URL or a data: URI in the data).'
    ],
    changes: [
      'Plain SVG instead of a canvas library inside a separate React root.',
      'The marks are kept as data, not only burned into pixels.',
      'Camera capture, location stamps and the upload pipeline are left to the host.'
    ],
    files: [file('annotate.ts'), ...shared],
    source: ['fieldTypes/ImageViewField/render/ImageViewFieldRenderer.js', 'components/FormImageUploader/ImagePaintEditor.tsx', 'components/FormImageUploader/editorHistory.ts'],
    reading: [{ label: 'Reference · Components', to: '/docs/reference/components' }],
    variants: [
      {
        id: 'plan', title: 'Mark up a floor plan', focus: 'site_marks',
        try: 'Pick Box and drag over a rack, pick Text and click to place a note. Undo, redo, then look at the value: every mark is data in image pixels.',
        schema: form('annotate_plan', [{ type: 'imageannotate', key: 'site_marks', label: 'Where is the fault?', annotate_config: { image_source: 'expression', image_expression: '=plan' } }]),
        data: { plan: SAMPLE_PICTURE, site_marks: { image: { name: 'image', width: 800, height: 500 }, marks: [{ tool: 'arrow', color: '#E5484D', size: 5, x1: 330, y1: 140, x2: 462, y2: 150 }] } }
      },
      {
        id: 'upload', title: 'Your own picture', focus: 'photo_marks',
        try: 'Choose a picture from your device. It stays in the browser: only its name, size and the marks go into the data. Download PNG flattens it.',
        schema: form('annotate_upload', [{ type: 'imageannotate', key: 'photo_marks', label: 'Photo', annotate_config: { image_source: 'upload', tools: ['arrow', 'rect', 'text'], max_marks: 10 } }])
      },
      {
        id: 'readonly', title: 'Read-only review', focus: 'site_marks',
        try: 'A reviewer sees the marks but no tools, and can still download the PNG.',
        schema: form('annotate_readonly', [{ type: 'imageannotate', key: 'site_marks', label: 'Marked by the field team', readonly: true, annotate_config: { image_source: 'expression', image_expression: '=plan' } }]),
        data: {
          plan: SAMPLE_PICTURE,
          site_marks: { image: { name: 'image', width: 800, height: 500 }, marks: [
            { tool: 'rect', color: '#E5484D', size: 5, x1: 535, y1: 70, x2: 615, y2: 230 },
            { tool: 'text', color: '#E5484D', size: 4, x: 520, y: 62, text: 'Rack B: no power' },
            { tool: 'highlight', color: '#1A56DB', size: 5, points: [80, 260, 200, 260, 330, 262] }
          ] }
        }
      }
    ]
  },
  {
    slug: 'attachment',
    title: 'Attachment',
    type: 'fileupload',
    kind: 'New type',
    letter: 'F',
    summary: 'Drop or choose files, with count, size and type limits. Files stay in the browser until the host uploads them at submit.',
    adds: [
      'Drag and drop, or a file picker.',
      'Limits: most files, most MB in total, allowed or blocked extensions.',
      'Image previews; a clear pending/stored state for every file.',
      'The host uploads pending files at submit and stores references instead.'
    ],
    changes: [
      'Upload goes through a mock host adapter (attachments.uploadPending()).',
      'Preview object URLs are revoked when a file is removed or the field goes away.',
      'File objects are kept by a service, not on the event bus; the data stays JSON.'
    ],
    usesUpload: true,
    files: [file('attachment.ts'), file('mockApi.ts'), ...shared],
    source: ['fieldTypes/attachment/render/', 'components/FileUpload/FileUpload.tsx'],
    reading: [
      { label: 'A18 · The file handling lifecycle', to: '/articles/18-file-handling-lifecycle' },
      { label: 'Reference · Components', to: '/docs/reference/components' }
    ],
    variants: [
      {
        id: 'limits', title: 'Images and PDFs, at most 3', focus: 'evidence',
        try: 'Choose files (a .txt is refused), then press "Submit as the host": pending files are uploaded and replaced by references.',
        schema: form('attachment_limits', [{
          type: 'fileupload', key: 'evidence', label: 'Evidence', description: 'Photos or the signed form.',
          validate: { required: true, maxFileNumber: 3, maxTotalSize: 5, attachedValidationType: 'whitelist', whitelistAttachment: 'png, jpg, jpeg, pdf' }
        }])
      },
      {
        id: 'stored', title: 'Stored files, read-only', focus: 'evidence',
        try: 'These files were uploaded earlier: the data holds references only. Read-only hides Remove and the drop zone.',
        schema: form('attachment_stored', [{ type: 'fileupload', key: 'evidence', label: 'Evidence', readonly: true }]),
        data: { evidence: [{ ref: 'file-0001', name: 'site-photo.jpg', size: 284311, type: 'image/jpeg' }, { ref: 'file-0002', name: 'signed-form.pdf', size: 91022, type: 'application/pdf' }] }
      }
    ]
  }
];

export const componentBySlug = (slug: string) => COMPONENTS.find((c) => c.slug === slug) || null;

/** Coming in the next part. */
export const TIER2: { title: string; summary: string }[] = [];
