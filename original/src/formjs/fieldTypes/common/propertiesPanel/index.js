// /formjs/fieldTypes/common/propertiesPanel/index.js

import AutoFillPropertiesProvider from './AutoFillPropertiesProvider';

/**
 * Shared Auto-Fill Properties Panel Module
 * 
 * This creates a SINGLE instance of AutoFillPropertiesProvider
 * that handles textfield, number, and textarea fields.
 * 
 * Import this module in your main index.ts instead of importing
 * separate modules for each field type.
 */
export default {
  __init__: ['autoFillPropertiesProvider'],
  autoFillPropertiesProvider: ['type', AutoFillPropertiesProvider]
};