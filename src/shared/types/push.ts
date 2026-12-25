/** Уведомления на этом устройстве */
export enum PushState {
  /** Включены */
  On = 'on',
  /** Выключены, можно включить */
  Off = 'off',
  /** Запрещены в настройках телефона или браузера */
  Denied = 'denied',
  /** iPhone: сначала добавить приложение на экран "Домой" */
  NeedsInstall = 'needs-install',
  /** Браузер их не умеет */
  Unsupported = 'unsupported',
}
