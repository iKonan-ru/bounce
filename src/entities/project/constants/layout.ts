import type { ProjectLayout } from '../types/layout';

/** Раскладка, пока человек ничего не менял: все проекты по названию */
export const EMPTY_LAYOUT: ProjectLayout = {
  order: [],
  pinned: [],
  groups: [],
};

/** Разделитель id свёрнутых групп в хранилище устройства */
export const ID_SEPARATOR = ',';
