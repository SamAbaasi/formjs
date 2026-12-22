// extension/evaluations.ts
import { BindingEvaluator } from "./FeelRuntimeEvaluator/BindingEvaluator";
import { LatestBindingEvaluator } from "./FeelRuntimeEvaluator/LatestBindingEvaluator";
import { DisabledEvaluator } from "./FeelRuntimeEvaluator/DisabledEvaluator";
import { RequiredEvaluator } from "./FeelRuntimeEvaluator/RequiredEvaluator";
import { FormDataProvider } from "./FormDataProvider";
import { HideEvaluator } from "./FeelRuntimeEvaluator/HideEvaluator";
import { PersistentEvaluator } from "./FeelRuntimeEvaluator/PersistentEvaluator";
import { ShowLatestValueEvaluator } from "./FeelRuntimeEvaluator/ShowLatestValueEvaluator";
import { RecordAutoFillEvaluator } from "./FeelRuntimeEvaluator/RecordAutoFillEvaluator";  // ✅ Add
import { FeelContextProvider } from "./FeelContextProvider";
import { ReadonlyEvaluator } from "./FeelRuntimeEvaluator/ReadonlyEvaluator";
// import { GridFieldValidationEvaluator } from "./GridFieldValidation/GridFieldValidationEvaluator";

export default {
  __init__: [
    'feelContextProvider',
    'latestBindingEvaluator',
    'bindingEvaluator', 
    'disabledEvaluator', 
    'readonlyEvaluator',
    'requiredEvaluator',
    'formDataProvider',
    'persistentEvaluator',
    'showLatestValueEvaluator',
    'hideEvaluator',
    'recordAutoFillEvaluator' ,
    // 'gridFieldValidationEvaluator'
  ],
  feelContextProvider: ['type', FeelContextProvider],
  latestBindingEvaluator: ['type', LatestBindingEvaluator],
  bindingEvaluator: ['type', BindingEvaluator],
  disabledEvaluator: ['type', DisabledEvaluator],
  readonlyEvaluator: ['type', ReadonlyEvaluator],
  requiredEvaluator: ['type', RequiredEvaluator],
  formDataProvider: ['type', FormDataProvider],
  persistentEvaluator: ['type', PersistentEvaluator],
  showLatestValueEvaluator: ['type', ShowLatestValueEvaluator],
  hideEvaluator: ['type', HideEvaluator],
  recordAutoFillEvaluator: ['type', RecordAutoFillEvaluator],
  // gridFieldValidationEvaluator: ['type', GridFieldValidationEvaluator]
};