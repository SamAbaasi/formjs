import type { ReaderField } from './ruleReader';
import type { OpenForm } from './formFile';
import type { Talk, follow } from './talk';
export const followFa = (_m: string, _t: Talk, _f: ReaderField[]): ReturnType<typeof follow> => null;
export const smallTalkFa = (_t: string): string | null => null;
export const aboutFormFa = (_t: string, _f: OpenForm | null): string | null => null;
