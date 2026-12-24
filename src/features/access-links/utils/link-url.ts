import { LINK_PATH } from '../constants/access-links';

/** Адрес одноразовой ссылки: ключ после "#" не уходит на сервер и в журналы */
export function getLinkUrl(token: string): string {
  return `${window.location.origin}${LINK_PATH}#${token}`;
}
