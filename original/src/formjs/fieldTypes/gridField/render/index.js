import { GridFieldRenderer, gridType } from './Gridfield';

/*
 * This is the module definition of the custom field. This goes
 * into the Form instance via `additionalModules`.
 */
class CustomFormFields {
  constructor(formFields) {
    formFields.register(gridType, GridFieldRenderer);
  }
}

// ADD this missing dependency injection
CustomFormFields.$inject = [ 'formFields' ];

export default {
  __init__: [ 'gridField' ],
  gridField: [ 'type', CustomFormFields ]
};