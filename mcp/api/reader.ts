import PocketBase from 'pocketbase';
import type { Project } from '@/entities/project';
import { getProjectRole } from '@/entities/project';
import type { User } from '@/entities/user';
import { Collections, getCollection } from '@/shared/api';
import type { Reader, Session } from '../types/mcp';

/** Данные читаются по правам человека: закрытого для него PocketBase не отдаст и здесь */
export async function createReader(
  pocketbaseUrl: string,
  siteUrl: string,
  session: Session
): Promise<Reader> {
  const client = new PocketBase(pocketbaseUrl);
  client.autoCancellation(false);
  client.authStore.save(session.token, null);
  const [projects, users] = await Promise.all([
    getCollection(client, Collections.Projects).getFullList<Project>({
      sort: 'name',
    }),
    getCollection(client, Collections.Users).getFullList<
      Pick<User, 'id' | 'username' | 'name'>
    >({ fields: 'id,username,name' }),
  ]);

  return {
    client,
    userId: session.user,
    siteUrl,
    projects: new Map(
      projects
        .filter((project) => getProjectRole(project, session.user))
        .map((project) => [project.id, project])
    ),
    names: new Map(
      users.flatMap(({ id, username, name }) => [
        [id, name],
        [`@${username}`, name],
      ])
    ),
  };
}

/** Проект по id; чужого и несуществующего для человека нет */
export function getProject(reader: Reader, id: string): Project {
  const project = reader.projects.get(id);

  if (!project) {
    throw new Error('Проект не найден или нет доступа.');
  }

  return project;
}

/** Проекты вызова: один названный или все */
export function pickProjects(
  reader: Reader,
  id: string | undefined
): Project[] {
  return id ? [getProject(reader, id)] : [...reader.projects.values()];
}

/** Условие PocketBase: записи одного проекта; без проекта - всех доступных */
export function getProjectCondition(
  reader: Reader,
  id: string | undefined
): string {
  return id ? reader.client.filter('project = {:id}', { id }) : 'project != ""';
}
