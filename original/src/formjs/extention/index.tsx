// extension/index.ts
import { FeelExpressionPropertiesProvider } from './BindingEntry/PropertiesProvider';
import { LatestBindingPropertiesProvider } from './LatestBindingEntry/LatestBindingPropertiesProvider';
import { DisabledPropertiesProvider } from './DisabledEntry/PropertiesProvider';
import { RequiredPropertiesProvider } from './RequiredEntry/PropertiesProvider';
import { ReadonlyPropertiesProvider } from './ReadonlyEntry/PropertiesProvider';
import { PersistentPropertiesProvider } from './PersistentEntry/PersistentPropertiesProvider';
import { ShowLatestValuePropertiesProvider } from './ShowLatestValueEntry/ShowLatestValuePropertiesProvider';

export default {
  __init__: [
    'latestBindingPropertiesProvider',
    'feelExpressionPropertiesProvider', 
    'disabledPropertiesProvider', 
    'requiredPropertiesProvider',
    'readonlyPropertiesProvider',
    'showLatestValuePropertiesProvider',
    'persistentPropertiesProvider',
  ],
  latestBindingPropertiesProvider: ['type', LatestBindingPropertiesProvider],
  feelExpressionPropertiesProvider: ['type', FeelExpressionPropertiesProvider],
  disabledPropertiesProvider: ['type', DisabledPropertiesProvider],
  requiredPropertiesProvider: ['type', RequiredPropertiesProvider],
  readonlyPropertiesProvider: ['type', ReadonlyPropertiesProvider],
  showLatestValuePropertiesProvider: ['type', ShowLatestValuePropertiesProvider],
  persistentPropertiesProvider: ['type', PersistentPropertiesProvider],
};


