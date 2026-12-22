// src/formjs/extention/validation/index.js

import { DateTimeValidationPropertiesProvider } from './DateTimeValidationPropertiesProvider';
import { DateTimeValidationEvaluator } from './DateTimeValidationEvaluator';
import { DateTimeValidationValidator } from './DateTimeValidationValidator';

// Properties Panel Extension (Editor)
export const DateTimeValidationPropertiesExtension = {
  __init__: ['dateTimeValidationPropertiesProvider'],
  dateTimeValidationPropertiesProvider: ['type', DateTimeValidationPropertiesProvider]
};

// Runtime Extension (Form) - Both evaluator and validator
export const DateTimeValidationEvaluatorExtension = {
  __init__: ['dateTimeValidationEvaluator', 'dateTimeValidationValidator'],
  dateTimeValidationEvaluator: ['type', DateTimeValidationEvaluator],
  dateTimeValidationValidator: ['type', DateTimeValidationValidator]
};

export default DateTimeValidationPropertiesExtension;