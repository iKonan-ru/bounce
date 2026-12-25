/** Место, занятое файлами одного человека, байты */
export interface StorageUsage {
  used: number;
  limit: number;
}

/** Место на сервере */
export interface Storage {
  /** Свободно на диске, байты */
  free: number;
  /** Места мало: новые файлы не принимаются */
  is_full: boolean;
  /** По id человека */
  users: Record<string, StorageUsage | undefined>;
}

/** Пропсы строки о месте на сервере */
export interface StorageStatusProps {
  storage: Storage;
}
