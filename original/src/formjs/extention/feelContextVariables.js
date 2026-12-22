import { GENERAL_INFORMATION_KEYS } from './FeelContextProvider';

export function getFeelVariables(variablesService) {
  const formVariables = typeof variablesService === 'function'
    ? variablesService()
    : [];
  const names = Array.isArray(formVariables)
    ? formVariables.map(variable =>
        typeof variable === 'string' ? variable : variable?.name
      )
    : [];

  return [...new Set([
    ...names.filter(Boolean),
    ...GENERAL_INFORMATION_KEYS
  ])].map(name => ({ name }));
}
