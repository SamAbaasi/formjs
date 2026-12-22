// Lesson samples of writing group a2 (Phase 6). Same shape as LESSON_SAMPLES in index.ts.
import type { Sample } from '../index';
import siteVisitPanel from './15-site-visit-panel.form.json';
import entryToolkit from './20-entry-toolkit.form.json';
import cascadingSites from './22-cascading-sites.form.json';
import searchableTeam from './23-searchable-team.form.json';
import listEditors from './24-list-editors.form.json';
import gridCsv from './25-grid-csv.form.json';

const VISITS = [
  { id: 'V-101', site: 'North-01', status: 'open' },
  { id: 'V-102', site: 'North-02', status: 'closed' },
  { id: 'V-103', site: 'South-04', status: 'open' },
  { id: 'V-104', site: 'East-02', status: 'waiting' },
  { id: 'V-105', site: 'West-06', status: 'closed' },
  { id: 'V-106', site: 'South-01', status: 'open' }
];

export const GROUP_SAMPLES: Sample[] = [
  { id: '15-site-visit-panel', title: 'Lesson 15 · A site visit (Properties Panel)', schema: siteVisitPanel },
  { id: '20-entry-toolkit', title: 'Lesson 20 · The entry toolkit', schema: entryToolkit, data: { visits: VISITS } },
  { id: '22-cascading-sites', title: 'Lesson 22 · Cascading region and site', schema: cascadingSites },
  { id: '23-searchable-team', title: 'Lesson 23 · A searchable select', schema: searchableTeam },
  { id: '24-list-editors', title: 'Lesson 24 · List editors', schema: listEditors },
  { id: '25-grid-csv', title: 'Lesson 25 · Grid import and export', schema: gridCsv }
];
