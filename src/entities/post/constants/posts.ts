import { PostStatus } from '../types/post';

/** Дней в неделе */
export const DAYS_IN_WEEK = 7;

/** До скольки дней сдвиг в целых неделях пишется неделями: до четырёх недель */
export const WEEKS_SPAN_MAX_DAYS = 28;

/** Ключ сортировки публикации без даты: в конце списка */
export const NO_DATE_SORT_KEY = '9999';

/** Цвет точки статуса публикации */
export const POST_STATUS_DOT: Record<PostStatus, string> = {
  [PostStatus.idea]: 'bg-led-off',
  [PostStatus.preparing]: 'bg-led-amber',
  [PostStatus.ready]: 'bg-led-cyan',
  [PostStatus.published]: 'bg-led-green',
};
