/** Корень ключа запроса: первая часть */
export enum QueryRoot {
  /** Проекты */
  Projects = 'projects',
  /** Своя раскладка проектов: группы, закреплённые и порядок */
  ProjectLayout = 'project_layouts',
  /** Песни вместе с этапами */
  Songs = 'songs',
  /** Видео вместе с этапами */
  Videos = 'videos',
  /** Карточки задач */
  ProjectTasks = 'project_tasks',
  /** Этапы задач; имя корня сохраняет совместимость */
  TaskStages = 'other_stages',
  /** Шаблоны этапов */
  StageTemplates = 'stage_templates',
  /** Шаблоны промо-плана */
  PromoTemplates = 'promo_templates',
  /** Пользователи */
  Users = 'users',
  /** Заметки */
  Notes = 'notes',
  /** Задачи */
  Tasks = 'tasks',
  /** События календаря */
  Events = 'events',
  /** У кого в проекте не включены уведомления */
  Unreachable = 'unreachable',
  /** Публикации контент-плана */
  Posts = 'posts',
  /** Публикации видео */
  VideoPosts = 'video_posts',
  /** Токен для ссылок на закрытые файлы */
  FileToken = 'file-token',
  /** Ключ для подключения 2FA */
  TotpSetup = 'totp-setup',
  /** Одноразовая ссылка: приглашение или новый пароль */
  AccessLink = 'access-link',
  /** Подключения ИИ */
  AiConnections = 'ai_connections',
  /** Приложение ИИ просит доступ */
  AiRequest = 'ai-request',
  /** Закрыт ли вход в учётную запись */
  AccountState = 'account-state',
}
