/** Логин: латиница в нижнем регистре, цифры, точка, дефис, подчёркивание; 3-32 знака */
export const USERNAME_RE = /^[a-z0-9][a-z0-9_.-]{2,31}$/;

/** Пробельные знаки: в логине их не бывает */
export const WHITESPACE_RE = /\s/g;

/** Предел длины логина */
export const USERNAME_MAX_LENGTH = 32;

/** Предел длины имени */
export const NAME_MAX_LENGTH = 60;

/** Наименьшая длина пароля */
export const PASSWORD_MIN_LENGTH = 8;

/** Сервер недоступен или ответил не по делу */
export const NO_CONNECTION = 'Сервер не отвечает. Проверьте соединение.';
