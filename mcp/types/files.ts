/** Файл записи в ответе инструментов */
export interface FileEntry {
  /** Коллекция, запись и имя в хранилище: с ним вызывают get_file */
  file_id: string;
  name: string;
  /** Что это: обложка, финальный трек, документ */
  kind: string;
}

/** Временная ссылка на один файл */
export interface Download {
  fileId: string;
  /** Ключ или токен подключения: права проверяются снова при скачивании */
  token: string;
  expiresAt: number;
}

/** Какую часть файла и в каком виде запросить */
export interface FileQuery {
  method?: string | undefined;
  range?: string | undefined;
  thumb?: string | undefined;
}
