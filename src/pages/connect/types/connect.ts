import type { AiRequest } from '@/features/ai-connections';
import type { Me } from '@/shared/types';

/** Пропсы разрешения доступа */
export interface ApprovePanelProps {
  /** Параметры входа из адреса страницы */
  request: string;
  client: AiRequest;
  me: Me;
}
