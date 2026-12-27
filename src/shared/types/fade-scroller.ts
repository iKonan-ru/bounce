import type { ReactNode, RefObject } from 'react';

/** Края полосы, за которыми есть ещё */
export interface ScrollEdges {
  hasMoreLeft: boolean;
  hasMoreRight: boolean;
}

/** Пропсы полосы с прокруткой вбок */
export interface FadeScrollerProps {
  className?: string;
  children: ReactNode;
}

/** Результат хука полосы с прокруткой вбок */
export interface UseFadeScrollerResult {
  scrollerRef: RefObject<HTMLDivElement | null>;
  edges: ScrollEdges;
  handleEdgesMeasure: () => void;
}
