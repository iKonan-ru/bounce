import {
  applyOptimisticEdit,
  Collections,
  getCollection,
  pb,
  queryKeys,
} from '@/shared/api';
import type { ProjectLayoutsResponse } from '@/shared/api';
import { QueryRoot } from '@/shared/types';
import { queryOptions } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { EMPTY_LAYOUT } from '../constants/layout';
import type { LayoutEdit, ProjectLayout } from '../types/layout';

/** Своя раскладка проектов: сервер отдаёт только её */
export const projectLayoutQuery = queryOptions({
  queryKey: queryKeys.projectLayout,
  queryFn: async (): Promise<ProjectLayout> => {
    const [record] = await getCollection(
      pb,
      Collections.ProjectLayouts
    ).getFullList<ProjectLayoutsResponse<ProjectLayout>>();

    return record?.layout ?? EMPTY_LAYOUT;
  },
});

/** Последнее сохранение: следующее ждёт его, иначе на сервере могла бы остаться прежняя раскладка */
let lastSave: Promise<unknown> = Promise.resolve();

/** Изменить свою раскладку: сразу в кэше, потом на сервере целиком */
export async function editProjectLayout(
  client: QueryClient,
  userId: string,
  edit: LayoutEdit
): Promise<void> {
  const { queryKey } = projectLayoutQuery;
  const layout = edit(client.getQueryData(queryKey) ?? EMPTY_LAYOUT);
  // запись одна на человека, её id - id человека: создаётся первым сохранением
  const save = async (): Promise<void> => {
    const batch = pb.createBatch();
    batch
      .collection(Collections.ProjectLayouts)
      .upsert({ id: userId, user: userId, layout });
    await batch.send();
  };

  await applyOptimisticEdit(
    client,
    QueryRoot.ProjectLayout,
    () => client.setQueryData(queryKey, layout),
    () => {
      const saving = lastSave.then(save);
      lastSave = saving.catch(() => undefined);

      return saving;
    }
  );
}
