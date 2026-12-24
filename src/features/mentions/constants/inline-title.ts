import { TITLE_ICON } from '@/shared/constants';
import { cn } from '@/shared/utils';

/** Самый длинный текст по умолчанию */
export const DEFAULT_MAX_LENGTH = 120;

/** Клавиша, которой отменяют правку */
export const ESCAPE_KEY = 'Escape';

/** Карандаш сразу за последним словом текста */
export const PENCIL_CLASS_NAME = cn(
  TITLE_ICON,
  '-translate-y-0.5 items-center justify-center align-middle text-dim'
);
