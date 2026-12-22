// @bpmn-io/properties-panel ships no TypeScript types. These are the parts we use.
declare module '@bpmn-io/properties-panel' {
  export const FeelEntry: any;
  export const FeelToggleSwitchEntry: any;
  export const SelectEntry: any;
  export const TextFieldEntry: any;
  export const CheckboxEntry: any;
  export const NumberFieldEntry: any;
  export function isNumberFieldEntryEdited(node: any): boolean;
  export const EventContext: any;
  export const LayoutContext: any;
  export const ListGroup: any;
  export function isFeelEntryEdited(node: any): boolean;
  export function isSelectEntryEdited(node: any): boolean;
  export function isTextFieldEntryEdited(node: any): boolean;
  export function isCheckboxEntryEdited(node: any): boolean;
}
