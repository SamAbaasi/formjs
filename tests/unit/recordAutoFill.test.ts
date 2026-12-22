// Record auto-fill (renamed from the source's auto-fill) with the mock record history.
// Source: extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js
import { describe, expect, it } from 'vitest';
import { formatForField } from '../../src/formjs/runtime/RecordAutoFillEvaluator';
import { recordAutoFillPatch } from '../../src/formjs/editor/fxProperties';
import { createRuntime, flush } from './helpers';

const record = {
  record: { record_number: 'REC-1', record_status: 'open', record_title: 'Printer offline' },
  history: [{ name: 'site_code', history: [{ value: 'S-7', time: '2026-01-01T00:00:00Z' }] }],
  otherRecords: {
    'REC-2': { fields: { resolution: 'Replaced the cable', tags: 'a, b', sites: ['North', 'South'] } },
    'REC-3': { resolution: 'Rebooted' }
  }
};

describe('current_record', () => {
  it('fills an empty field from the current record, once', () => {
    const rt = createRuntime({ components: [
      { key: 'title', type: 'textfield', recordAutoFill: { behavior: 'current_record', currentRecordFieldName: 'record_title' } },
      { key: 'site', type: 'textfield', recordAutoFill: { behavior: 'current_record', currentRecordFieldName: 'site_code' } }
    ] }, {}, { record });
    expect(rt.data().title).toBe('Printer offline');
    expect(rt.data().site).toBe('S-7');
    rt.setValue('title', 'My own title');
    expect(rt.data().title).toBe('My own title');
  });

  it('never overwrites a value and respects the condition', () => {
    const rt = createRuntime({ components: [
      { key: 'title', type: 'textfield', recordAutoFill: { behavior: 'current_record', currentRecordFieldName: 'record_title' } },
      { key: 'other', type: 'textfield', recordAutoFill: { behavior: 'current_record', currentRecordFieldName: 'record_title', condition: '=record.record_status = "closed"' } }
    ] }, { title: 'typed' }, { record });
    expect(rt.data().title).toBe('typed');
    expect(rt.data().other).toBeUndefined();
  });
});

describe('another_record', () => {
  const schema = { components: [
    { key: 'linked', type: 'textfield' },
    { key: 'resolution', type: 'textarea', recordAutoFill: { behavior: 'another_record', recordFieldKey: 'linked', fieldName: 'resolution' } },
    { key: 'site', type: 'select', values: [], recordAutoFill: { behavior: 'another_record', recordFieldKey: 'linked', fieldName: 'sites', populateOptions: true } }
  ] };

  it('fetches the picked record and fills the field', async () => {
    const rt = createRuntime(schema, {}, { record });
    rt.setValue('linked', 'REC-2');
    await flush();
    expect(rt.data().resolution).toBe('Replaced the cable');
    expect(rt.schema().components[2].values).toEqual([{ label: 'North', value: 'North' }, { label: 'South', value: 'South' }]);
  });

  it('clears the dependent field when another record is picked', async () => {
    const rt = createRuntime(schema, {}, { record });
    rt.setValue('linked', 'REC-2');
    await flush();
    rt.setValue('linked', 'REC-404');
    expect(rt.data().resolution).toBeNull();
    await flush();
    expect(rt.data().resolution).toBeNull();
    rt.setValue('linked', 'REC-3');
    await flush();
    expect(rt.data().resolution).toBe('Rebooted');
  });

  it('still looks up when the mapping is finished after the record was picked', async () => {
    const partial = { components: [
      { key: 'linked', type: 'textfield' },
      { key: 'resolution', type: 'textfield', recordAutoFill: { behavior: 'another_record', recordFieldKey: 'linked' } }
    ] };
    const rt = createRuntime(partial, {}, { record });
    rt.setValue('linked', 'REC-2');
    await flush();
    expect(rt.data().resolution ?? null).toBeNull();
    // the author finishes the mapping; the picked record stays the same
    rt.schema().components[1].recordAutoFill.fieldName = 'resolution';
    rt.setValue('note', 'any change');
    await flush();
    expect(rt.data().resolution).toBeTruthy();
  });

  it('clears a text field with an empty string, so its input empties too', async () => {
    const text = { components: [
      { key: 'linked', type: 'textfield' },
      { key: 'resolution', type: 'textfield', recordAutoFill: { behavior: 'another_record', recordFieldKey: 'linked', fieldName: 'resolution' } }
    ] };
    const rt = createRuntime(text, {}, { record });
    rt.setValue('linked', 'REC-2');
    await flush();
    expect(rt.data().resolution).toBeTruthy();
    rt.setValue('linked', 'REC-404');
    expect(rt.data().resolution).toBe('');
  });
});

describe('formatForField', () => {
  it('turns record values into what each field type stores', () => {
    expect(formatForField('12', { type: 'number' })).toBe(12);
    expect(formatForField('a, b', { type: 'checklist' })).toEqual(['a', 'b']);
    expect(formatForField('["x","y"]', { type: 'taglist' })).toEqual(['x', 'y']);
    expect(formatForField(['x', 'y'], { type: 'select' })).toBe('x');
    expect(formatForField('true', { type: 'checkbox' })).toBe(true);
    expect(formatForField('', { type: 'textfield' })).toBeNull();
  });
});

describe('recordAutoFillPatch (editor)', () => {
  it('writes one recordAutoFill object and clears it with the behaviour', () => {
    const field = { id: 'f', key: 'a', type: 'textfield' };
    const on = recordAutoFillPatch(field, 'behavior', 'current_record');
    expect(on).toEqual({ recordAutoFill: { behavior: 'current_record' } });
    const named = recordAutoFillPatch({ ...field, ...on }, 'currentRecordFieldName', 'record_title');
    expect(named.recordAutoFill).toEqual({ behavior: 'current_record', currentRecordFieldName: 'record_title' });
    const switched = recordAutoFillPatch({ ...field, ...named }, 'behavior', 'another_record');
    expect(switched.recordAutoFill).toEqual({ behavior: 'another_record' });
    expect(recordAutoFillPatch({ ...field, ...named }, 'behavior', '')).toEqual({ recordAutoFill: undefined });
  });
});
