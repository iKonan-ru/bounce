import type { ScrollEdges } from '../types/fade-scroller';

/** Запас в пикселях, с которым край полосы считается достигнутым */
export const EDGE_TOLERANCE_PX = 1;

/** Градиент над краем полосы, за которым есть ещё */
export const FADE_CLASS_NAME =
  'pointer-events-none absolute inset-y-0 w-10 from-console to-transparent transition-opacity';

/** Ничего не скрыто ни с одного края */
export const NO_SCROLL_EDGES: ScrollEdges = {
  hasMoreLeft: false,
  hasMoreRight: false,
};
