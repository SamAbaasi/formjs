/** Opens the Ask panel from anywhere on a page, without loading it first. */
export type AskTab = 'ask' | 'form';
export const ASK_EVENT = 'fg-ask';
export const openAsk = (tab: AskTab, from?: HTMLElement) => window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail: { tab, from } }));
