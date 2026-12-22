import GridFieldPropertiesProvider from './GridFieldPropertiesProvider';

/**
 * Editor-specific module for GridField
 * Use this when initializing the Form Editor (not the Form Renderer)
 * 
 * Example usage:
 * import GridFieldEditorModule from './GridFieldEditorModule';
 * 
 * const editor = new FormEditor({
 *   container,
 *   additionalModules: [
 *     GridFieldEditorModule
 *   ]
 * });
 */
export default {
  __init__: ['gridFieldPropertiesProvider'],
  gridFieldPropertiesProvider: ['type', GridFieldPropertiesProvider]
};