// src/formjs/extention/GridFieldValidation/GridFieldValidationModule.js

import { GridFieldValidationEvaluator } from './GridFieldValidationEvaluator';
import { GridFieldValidationValidator } from './GridFieldValidationValidator';

export default {
  __init__: ['gridFieldValidationEvaluator', 'gridFieldValidationValidator'],
  gridFieldValidationEvaluator: ['type', GridFieldValidationEvaluator],
  gridFieldValidationValidator: ['type', GridFieldValidationValidator]
};