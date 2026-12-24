/** Текущий пользователь */
export interface Me {
  id: string;
  collectionId: string;
  collectionName: string;
  avatar: string;
  username: string;
  name: string;
  isAdmin: boolean;
  /** Главный разрешил создавать проекты (главному можно всегда) */
  canCreateProjects: boolean;
  isTotpEnabled: boolean;
  /** 2FA обязательна администраторам и создателям проектов, остальным - по желанию */
  isTotpRequired: boolean;
  /** Обязательная 2FA не подключена: данных PocketBase не отдаёт, сначала экран подключения */
  isTotpMissing: boolean;
}
