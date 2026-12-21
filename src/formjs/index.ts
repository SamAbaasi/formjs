/**
 * Form Logics extension entry point.
 * "Standard" mode loads none of these; "Extended" mode loads them into the editor and viewer.
 *
 * Source: index.ts (CustomFormEditor / CustomForm module lists). As there, the evaluators
 * and FieldLock are viewer-only, and FieldLock comes last.
 */
import { FormLogicsEditorModule } from './editor/FormLogicsPropertiesProvider';
import { FieldLockModule, FormLogicsRuntimeModule } from './runtime';

export const editorModules: any[] = [FormLogicsEditorModule];
export const viewerModules: any[] = [FormLogicsRuntimeModule, FieldLockModule /* last: it wraps every registered field */];

export { FormLogicsEditorModule, FormLogicsRuntimeModule, FieldLockModule };
