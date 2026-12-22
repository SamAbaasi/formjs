/**
 * Form Logics extension entry point.
 * "Standard" mode loads none of these; "Extended" mode loads them into the editor and viewer.
 *
 * Source: index.ts (CustomFormEditor / CustomForm module lists). As there, the components
 * load in both, the evaluators and FieldLock are viewer-only, and FieldLock comes last.
 */
import { FormLogicsEditorModule } from './editor/FormLogicsPropertiesProvider';
import { FieldLockModule, FormLogicsRuntimeModule } from './runtime';
import { FieldsEditorModule, FieldsViewerModule } from './fields';

// Components first (they register field types), the runtime next, FieldLock last.
export const editorModules: any[] = [FieldsEditorModule, FormLogicsEditorModule];
export const viewerModules: any[] = [FieldsViewerModule, FormLogicsRuntimeModule, FieldLockModule /* last: it wraps every registered field */];

export { FormLogicsEditorModule, FormLogicsRuntimeModule, FieldLockModule, FieldsEditorModule, FieldsViewerModule };
