import type PocketBase from 'pocketbase';
import type { Project } from '@/entities/project';

/** Подключение, от имени которого пришёл запрос */
export interface Session {
  connection: string;
  /** Короткий токен человека: данные читаются по его правам */
  token: string;
  user: string;
}

/** Всё, что нужно инструменту: клиент с правами человека и его проекты */
export interface Reader {
  client: PocketBase;
  userId: string;
  /** Адрес сайта для ссылок на записи */
  siteUrl: string;
  projects: ReadonlyMap<string, Project>;
  /** Имена людей по id и по логину */
  names: ReadonlyMap<string, string>;
}

/** Вид материала */
export type MaterialKind = 'song' | 'video' | 'task';
