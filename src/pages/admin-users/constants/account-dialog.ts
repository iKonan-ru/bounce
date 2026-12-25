import type { MenuOption } from '@/shared/types';

/** Проект удаляется вместе с учётной записью */
export const DELETE_PROJECT = 'delete';

/** Проект остаётся за заблокированным */
export const KEEP_PROJECT = 'keep';

/** Вариант удаления проекта */
export const DELETE_PROJECT_OPTION: MenuOption<string> = {
  value: DELETE_PROJECT,
  label: 'Удалить проект',
};

/** Вариант без передачи проекта */
export const KEEP_PROJECT_OPTION: MenuOption<string> = {
  value: KEEP_PROJECT,
  label: 'Не передавать',
};

/** Что произойдёт при блокировке */
export const BLOCK_DESCRIPTION =
  'Вход закроется сразу. Записи, роли и назначения останутся. Разблокировать можно в любой момент.';

/** Что произойдёт при удалении */
export const REMOVE_DESCRIPTION =
  'Вернуть учётную запись будет нельзя. Личные заметки удалятся. Всё, что видят другие, останется с подписью "Удалённый пользователь".';

/** Что произойдёт при удалении вместе с заметками */
export const REMOVE_WITH_NOTES_DESCRIPTION =
  'Вернуть учётную запись будет нельзя. Удалятся все заметки и файлы в них. Задачи, дела и публикации останутся с подписью "Удалённый пользователь".';

/** Напоминание администратору после удаления */
export const BACKUP_REMINDER =
  'В старых резервных копиях данные остались. Сделайте новую копию.';
