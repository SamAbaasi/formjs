/**
 * Viewer (runtime) modules for Form Logics.
 *
 * Source: extention/evaluations.ts (the evaluator module) and
 * extention/FieldLock/FieldLock.ts (the FieldLock module), wired in index.ts (CustomForm).
 * Renamed: ticketAutoFillEvaluator -> recordAutoFillEvaluator. Added: formAccess,
 * recordHistory (mock) and formLogics (the scheduler). Dropped: formDataProvider, which had
 * no consumer in the source.
 */
import { FeelContextProvider } from '../feel/context';
import { FormAccess } from './formAccess';
import { RecordHistory } from './recordHistory';
import { BindingEvaluator, LatestBindingEvaluator } from './bindingEvaluators';
import { RecordAutoFillEvaluator } from './RecordAutoFillEvaluator';
import {
  DisabledEvaluator, HideEvaluator, PersistentEvaluator, ReadonlyEvaluator, RequiredEvaluator, ShowLatestValueEvaluator
} from './ruleEvaluators';
import { FormLogicsRuntime } from './FormLogicsRuntime';
import { DateTimeValidationEvaluator } from './DateTimeValidationEvaluator';
import { FieldLock } from './FieldLock';
import '../formLogics.css';

export const FormLogicsRuntimeModule = {
  __init__: [
    'formAccess',
    'feelContextProvider',
    'recordHistory',
    'latestBindingEvaluator',
    'bindingEvaluator',
    'recordAutoFillEvaluator',
    'hideEvaluator',
    'disabledEvaluator',
    'readonlyEvaluator',
    'requiredEvaluator',
    'persistentEvaluator',
    'showLatestValueEvaluator',
    'dateTimeValidationEvaluator',
    'formLogics'
  ],
  formAccess: ['type', FormAccess],
  feelContextProvider: ['type', FeelContextProvider],
  recordHistory: ['type', RecordHistory],
  latestBindingEvaluator: ['type', LatestBindingEvaluator],
  bindingEvaluator: ['type', BindingEvaluator],
  recordAutoFillEvaluator: ['type', RecordAutoFillEvaluator],
  hideEvaluator: ['type', HideEvaluator],
  disabledEvaluator: ['type', DisabledEvaluator],
  readonlyEvaluator: ['type', ReadonlyEvaluator],
  requiredEvaluator: ['type', RequiredEvaluator],
  persistentEvaluator: ['type', PersistentEvaluator],
  showLatestValueEvaluator: ['type', ShowLatestValueEvaluator],
  dateTimeValidationEvaluator: ['type', DateTimeValidationEvaluator],
  formLogics: ['type', FormLogicsRuntime]
};

/** Load LAST: it wraps every field type registered before it. */
export const FieldLockModule = {
  __init__: ['fieldLock'],
  fieldLock: ['type', FieldLock]
};

export {
  FeelContextProvider, FormAccess, RecordHistory, BindingEvaluator, LatestBindingEvaluator, RecordAutoFillEvaluator,
  DisabledEvaluator, HideEvaluator, PersistentEvaluator, ReadonlyEvaluator, RequiredEvaluator, ShowLatestValueEvaluator,
  FormLogicsRuntime, FieldLock, DateTimeValidationEvaluator
};
