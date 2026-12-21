// Sample forms. The four real-world samples are rebuilt from production forms with every
// company, product and person name replaced (see docs: samples/*). The starter is synthetic.
import starter from './starter-service-request.form.json';
import fieldVisit from './field-visit-accept.form.json';
import incidentWork from './incident-work-step.form.json';
import changeScoping from './change-request-scoping.form.json';
import recipients from './notification-recipients.form.json';

export type Sample = { id: string; title: string; schema: any; data?: Record<string, unknown> };

export const SAMPLES: Sample[] = [
  { id: 'starter-service-request', title: 'Starter · Service request', schema: starter },
  { id: 'field-visit-accept', title: 'Field visit · Accept assignment', schema: fieldVisit },
  { id: 'incident-work-step', title: 'Incident · Work step', schema: incidentWork },
  { id: 'change-request-scoping', title: 'Change request · Scoping', schema: changeScoping },
  { id: 'notification-recipients', title: 'Notification · Recipients', schema: recipients }
];

export const sampleById = (id: string | null) => SAMPLES.find((s) => s.id === id) || SAMPLES[0];
