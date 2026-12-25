import { pb, queryKeys } from '@/shared/api';
import { queryOptions } from '@tanstack/react-query';
import type { Storage } from '../types/storage';

/** Место на сервере и у каждого человека (pb_hooks/storage.pb.js); только для администратора */
export const storageQuery = queryOptions({
  queryKey: queryKeys.users.storage,
  queryFn: () => pb.send<Storage>('/api/bounce/storage', {}),
  staleTime: 0,
  gcTime: 0,
});
