import type { ReactNode } from 'react';
import { getFileSizeLabel } from '@/shared/utils';
import type { StorageStatusProps } from '../types/storage';

/** Сколько места осталось на сервере */
export function StorageStatus({ storage }: StorageStatusProps): ReactNode {
  const freeLabel = `На сервере свободно ${getFileSizeLabel(storage.free)}`;

  if (storage.is_full) {
    return (
      <p className="mb-4 text-sm text-led-red">
        {freeLabel}. Новые файлы не принимаются: удалите ненужные.
      </p>
    );
  }

  return <p className="mb-4 text-sm text-dim">{freeLabel}</p>;
}
