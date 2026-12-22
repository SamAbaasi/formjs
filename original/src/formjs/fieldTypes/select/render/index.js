// /formjs/fieldTypes/select/render/index.js

// import { Select, Taglist } from '@bpmn-io/form-js'; // built-in version, see below
import {SelectFieldRenderer, TaglistFieldRenderer} from './SelectFieldRenderer'

/**
 * Replaces how the form-js built-in "Select" and "Tag list" fields are drawn,
 * in the form viewer and in the form builder. Saved forms need no change.
 */
class SelectFieldModule {
  constructor(formFields) {
    formFields.register('select', SelectFieldRenderer)
    formFields.register('taglist', TaglistFieldRenderer)

    // Built-in form-js version, kept on purpose. To go back to it: uncomment
    // these two lines and the import above, and comment out the two lines above.
    // (To offer the fields in the builder palette again, also remove the
    // "Built-in Select and Tag list" rule in src/styles/vendors/_form-js.scss.)
    //
    // formFields.register('select', Select);
    // formFields.register('taglist', Taglist);
  }
}

SelectFieldModule.$inject = ['formFields']

export default {
  __init__: ['selectFieldModule'],
  selectFieldModule: ['type', SelectFieldModule],
}
