/** Тексты экрана "нет связи" */
export interface ConnectionText {
  title: string;
  text: string;
}

/** Пропсы экрана "нет связи" */
export interface ConnectionLostProps {
  /** Идёт проверка по нажатию */
  isChecking: boolean;
  onRetryClick: () => void;
}

/** Есть ли что показать в приложении */
export interface UseConnectionResult extends ConnectionLostProps {
  /** Связи нет, и на устройстве ничего не сохранено */
  isLost: boolean;
}
