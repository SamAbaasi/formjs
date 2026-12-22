/**
 * The Field Guide components (tier 1): Dropdown+, Date & time, radio and checklist with option
 * rules, dynamic list with limits, HTML from data, Attachment.
 *
 * A new type must be registered in the viewer AND the editor (the editor canvas and palette use
 * its own registry); the editor module also adds the Properties Panel groups.
 * Every module registers in `__init__`; later registrations win, so the overrides only need the
 * built-in type name. FieldLock (viewer) must still load after this module: it wraps whatever
 * is registered (see reference/components and reference/field-lock).
 *
 * Source: the render and propertiesPanel modules under fieldTypes/*, loaded by index.ts.
 */
import { DropdownField } from './dropdown';
import { DateTimeField } from './datetime';
import { ChecklistWithRules, RadioWithRules } from './choice';
import { DynamicListLimits, DynamicListWithLimits } from './dynamicList';
import { HtmlFromData } from './htmlField';
import { AttachmentField, Attachments } from './attachment';
import { DataTableField } from './datatable';
import { GridField, GridValidation } from './grid';
import { AnnotateField } from './annotate';
import { FieldsPropertiesProvider } from './panel';
import './fields.css';

export const FIELD_COMPONENTS: Record<string, any> = {
  dropdown: DropdownField,
  datetime: DateTimeField,
  radio: RadioWithRules,
  checklist: ChecklistWithRules,
  dynamiclist: DynamicListWithLimits,
  html: HtmlFromData,
  fileupload: AttachmentField,
  datatable: DataTableField,
  gridfield: GridField,
  imageannotate: AnnotateField
};

/**
 * The editor canvas gets the new types and the pure renderers only. Radio, checklist and HTML
 * keep form-js's own canvas renderers there: the editor overrides `html` with its own preview
 * (EditorHtml), and option rules need form data, which the editor does not have.
 */
const EDITOR_TYPES = ['dropdown', 'datetime', 'dynamiclist', 'fileupload', 'datatable', 'gridfield', 'imageannotate'];

const registerFields = (types: string[]) => class RegisterFields {
  static $inject = ['formFields'];
  constructor(formFields: { register(type: string, component: unknown): void }) {
    for (const type of types) formFields.register(type, FIELD_COMPONENTS[type]);
  }
};

/** Viewer: the fields, the row limits of dynamic lists and the pending-file store. */
export const FieldsViewerModule = {
  __init__: ['fgRegisterFields', 'fgDynamicListLimits', 'attachments', 'fgGridValidation'],
  fgRegisterFields: ['type', registerFields(Object.keys(FIELD_COMPONENTS))],
  fgDynamicListLimits: ['type', DynamicListLimits],
  attachments: ['type', Attachments],
  fgGridValidation: ['type', GridValidation]
};

/** Editor: the same fields (palette and canvas) and their Properties Panel groups. */
export const FieldsEditorModule = {
  __init__: ['fgRegisterFields', 'fgFieldsPropertiesProvider'],
  fgRegisterFields: ['type', registerFields(EDITOR_TYPES)],
  fgFieldsPropertiesProvider: ['type', FieldsPropertiesProvider]
};

export { DropdownField, DateTimeField, RadioWithRules, ChecklistWithRules, DynamicListWithLimits, HtmlFromData, AttachmentField, DataTableField, GridField, AnnotateField };
