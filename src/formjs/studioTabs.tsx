// Extra Studio drawer tabs that only make sense when the Form Logics modules are loaded
// (Extended mode). Phase 2 adds "Context" (the FEEL context) and "Runtime state".
import type { ComponentType } from 'react';
import type { FormLab, Schema } from '../lab/FormLab';

export type ExtensionTabProps = { lab: FormLab | null; schema: Schema; data: Record<string, unknown>; selected: any | null };
export const extensionTabs: { id: string; label: string; Component: ComponentType<ExtensionTabProps> }[] = [];
