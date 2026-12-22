import { date as feelDate } from 'feelin';

export const GENERAL_INFORMATION_KEYS = [
  'record_number',
  'record_title',
  'record_status',
  'record_phases',
  'current_processors',
  'creator',
  'creator_main_group',
  'create_time',
  'sla_status'
];

const GENERAL_INFORMATION_ALIASES = [
  'current_phases',
  'processors'
];

function toFeelTemporal(value, fieldType) {
  if (value === null || value === undefined || value === '') {
    return value;
  }

  if (value instanceof Date) {
    return feelDate(value.toISOString());
  }

  if (typeof value === 'string') {
    if ((fieldType === 'date' || fieldType === 'datetime') &&
        /^\d{4}-\d{2}-\d{2}/.test(value)) {
      const normalizedValue = value.replace(
        /^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/,
        '$1T$2'
      );
      return feelDate(normalizedValue);
    }

    if (fieldType === 'time' && /^\d{2}:\d{2}/.test(value)) {
      return feelDate(null, value);
    }
  }

  return value;
}

function coerceFormValue(value, fieldType) {
  if (value === null || value === undefined) {
    return null;
  }

  if (['date', 'datetime', 'time'].includes(fieldType)) {
    return toFeelTemporal(value, fieldType);
  }

  if (typeof value === 'string') {
    const numericValue = Number(value);
    return !Number.isNaN(numericValue) && value !== '' ? numericValue : value;
  }

  return value;
}

function normalizeProcessors(value) {
  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === 'string') {
    return value
      .split(',')
      .map(processor => processor.trim())
      .filter(Boolean);
  }

  return value == null ? null : [value];
}

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export class FeelContextProvider {
  constructor(eventBus) {
    this._recordContext = {};

    eventBus.on('record.context.set', event => {
      this._recordContext = this._normalizeRecordContext(event || {});
    });
  }

  _normalizeRecordContext(context) {
    const recordPhases = context.record_phases ?? context.current_phases ?? null;
    const currentProcessors = normalizeProcessors(
      context.current_processors ?? context.processors
    );
    const createTime = toFeelTemporal(
      context.create_time,
      context.create_time?.includes?.('T') ? 'datetime' : 'date'
    );

    return {
      record_number: context.record_number ?? null,
      record_title: context.record_title ?? null,
      record_status: context.record_status ?? null,
      record_phases: recordPhases,
      current_processors: currentProcessors,
      creator: context.creator ?? null,
      creator_main_group: context.creator_main_group ?? null,
      create_time: createTime ?? null,
      sla_status: context.sla_status ?? null,
      current_phases: recordPhases,
      processors: currentProcessors
    };
  }

  buildContext(data = {}, options = {}) {
    const context = {};
    const {
      form,
      includeSchemaFields = false,
      includeDefaultHelpers = true
    } = options;
    const components = this._getAllComponents(
      form?._state?.schema?.components || []
    );
    const fieldTypes = new Map(
      components
        .filter(component => component.key)
        .map(component => [component.key, component.type])
    );

    if (includeSchemaFields) {
      components.forEach(component => {
        if (component.key) {
          context[component.key] = null;
        }
      });
    }

    const reservedFormKeys = new Set([
      ...fieldTypes.keys(),
      ...Object.keys(data || {})
    ]);

    [...GENERAL_INFORMATION_KEYS, ...GENERAL_INFORMATION_ALIASES].forEach(key => {
      if (!reservedFormKeys.has(key)) {
        context[key] = this._recordContext[key] ?? null;
      }
    });

    Object.entries(data || {}).forEach(([key, value]) => {
      context[key] = value === null || value === undefined
        ? null
        : coerceFormValue(value, fieldTypes.get(key));
    });

    const nestedRecord = data?.record &&
      typeof data.record === 'object' &&
      !Array.isArray(data.record)
      ? data.record
      : {};

    const recordInformation = {
      ...this._recordContext,
      ...nestedRecord
    };
    context.record_info = recordInformation;

    if (!reservedFormKeys.has('record') || Object.keys(nestedRecord).length > 0) {
      context.record = recordInformation;
    }

    if (includeDefaultHelpers) {
      context.now = () => feelDate();
      context.today = () => {
        return feelDate(getLocalDateString());
      };
    }

    return context;
  }

  _getAllComponents(components = []) {
    return components.flatMap(component => [
      component,
      ...(Array.isArray(component.components)
        ? this._getAllComponents(component.components)
        : [])
    ]);
  }
}

FeelContextProvider.$inject = ['eventBus'];
