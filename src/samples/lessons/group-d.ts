// Lesson samples of writing group d (Phase 6). Same shape as LESSON_SAMPLES in index.ts.
import type { Sample } from '../index';
import { SAMPLE_PICTURE } from '../../components/samplePicture';
import dropdownSources from './58-dropdown-sources.form.json';
import gridWorkLog from './59-grid-work-log.form.json';
import tableVisits from './60-table-visits.form.json';
import listLimits from './61-list-limits.form.json';
import htmlNotice from './62-html-notice.form.json';
import annotatePlan from './63-annotate-plan.form.json';

export const GROUP_SAMPLES: Sample[] = [
  {
    id: '58-dropdown-sources', title: 'Lesson 58 · Dropdown+ data sources', schema: dropdownSources,
    data: {
      category: 'hardware',
      teams: [{ id: 't1', name: 'Service desk', active: true }, { id: 't2', name: 'Field crew', active: true }, { id: 't3', name: 'Old team', active: false }]
    }
  },
  {
    id: '59-grid-work-log', title: 'Lesson 59 · Grid: a work log', schema: gridWorkLog,
    data: { work_log: [{ task: 'Replace switch', day: '2026-03-02', hours: 3 }, { task: 'Cabling', day: '2026-03-03', hours: 14 }] }
  },
  {
    id: '60-table-visits', title: 'Lesson 60 · Table+: visits', schema: tableVisits,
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
  { id: '61-list-limits', title: 'Lesson 61 · Dynamic list with limits', schema: listLimits },
  {
    id: '62-html-notice', title: 'Lesson 62 · HTML with data', schema: htmlNotice,
    data: {
      notice: '<h3>Planned work</h3><p>The site <b>{{site_name}}</b> is closed on Friday. Book visits for next week.</p>',
      unsafe: '<p>Hello</p><img src="data:image/png;base64,AAAA" alt="" onerror="alert(1)"><script>alert(2)</script><p><a href="javascript:alert(3)">a link</a></p>'
    }
  },
  {
    id: '63-annotate-plan', title: 'Lesson 63 · Image annotation', schema: annotatePlan,
    data: { plan: SAMPLE_PICTURE, site_marks: { image: { name: 'image', width: 800, height: 500 }, marks: [{ tool: 'arrow', color: '#E5484D', size: 5, x1: 330, y1: 140, x2: 462, y2: 150 }] } }
  }
];
