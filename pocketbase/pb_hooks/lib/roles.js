// Роли в проекте (pb_hooks/roles.pb.js): у каждого человека в проекте одна роль, владелец - не в
// списках участников. Загрузка файлов - отдельное право (projects.uploaders).

/** Поля проекта со списками участников по ролям */
const ROLE_LISTS = ['editors', 'contributors', 'commenters', 'viewers'];

/** Роли, которым право загружать файлы даёт владелец */
const UPLOAD_CHOICE_LISTS = ['contributors', 'commenters'];

/** Роль, у которой право загружать файлы есть сразу */
const UPLOAD_DEFAULT_LIST = 'contributors';

/** Поле проекта с теми, кому разрешены файлы */
const UPLOADERS_FIELD = 'uploaders';

/** Go-срез из записи - в обычный массив */
function getIds(record, field) {
  const ids = [];
  for (const id of record.getStringSlice(field)) {
    ids.push(id);
  }

  return ids;
}

/** У каждого человека в проекте одна роль; иначе - отказ с полем, где нашёлся повтор */
function validateRoles(project) {
  const owner = project.getString('owner');
  const seenIds = new Set();
  for (const roleList of ROLE_LISTS) {
    for (const userId of project.getStringSlice(roleList)) {
      const isRepeated = userId === owner || seenIds.has(userId);

      if (isRepeated) {
        const errors = {};
        errors[roleList] = new ValidationError(
          'role_conflict',
          'У каждого участника одна роль.'
        );
        throw new BadRequestError(
          'У каждого участника проекта одна роль.',
          errors
        );
      }

      seenIds.add(userId);
    }
  }
}

/** Запрос сам называет, кому разрешены файлы: полем целиком или uploaders+ и uploaders- */
function checkIsUploadersSent(event) {
  return Object.keys(event.requestInfo().body).some((key) =>
    key.startsWith(UPLOADERS_FIELD)
  );
}

/**
 * Право загружать файлы следует за ролью
 *
 * Новая роль приносит своё значение (исполнителю - да, пишущему заметки - нет), прежняя сохраняет
 * выбор владельца. В списке остаются только те, у кого это право вообще выбирается
 */
function syncUploaders(project, isSent) {
  const before = project.original();
  const chosen = getIds(project, UPLOADERS_FIELD);
  const uploaders = [];
  for (const roleList of UPLOAD_CHOICE_LISTS) {
    const beforeIds = getIds(before, roleList);
    for (const userId of getIds(project, roleList)) {
      const shouldKeep = isSent || beforeIds.includes(userId);
      const isUploader = shouldKeep
        ? chosen.includes(userId)
        : roleList === UPLOAD_DEFAULT_LIST;

      if (isUploader) {
        uploaders.push(userId);
      }
    }
  }
  project.set(UPLOADERS_FIELD, uploaders);
}

/**
 * Запомнить людей проекта: ушедшие остаются, чтобы участники видели имена авторов
 *
 * Кого уже нет в базе, в списке быть не должно: с ним проект не сохраняется
 */
function rememberPeople(app, project) {
  const people = new Set(getIds(project.original(), 'people'));
  people.add(project.getString('owner'));
  for (const roleList of ROLE_LISTS) {
    for (const userId of getIds(project, roleList)) {
      people.add(userId);
    }
  }
  const existing = app.findRecordsByIds('users', Array.from(people));
  project.set(
    'people',
    existing.map((user) => user.id)
  );
}

/** Человек может загружать файлы в проект */
function checkCanUpload(project, userId) {
  const isEditor =
    project.getString('owner') === userId ||
    getIds(project, 'editors').includes(userId);

  return isEditor || getIds(project, UPLOADERS_FIELD).includes(userId);
}

/** Человеку разрешены файлы хотя бы в одном проекте; точное право проверяется при сохранении */
function checkCanUploadAnywhere(app, userId) {
  const projects = app.findRecordsByFilter(
    'projects',
    `owner = {:id} || editors.id ?= {:id} || ${UPLOADERS_FIELD}.id ?= {:id}`,
    '',
    1,
    0,
    { id: userId }
  );

  return projects.length > 0;
}

/** Убрать человека из всех списков проекта */
function removeMember(project, userId) {
  for (const field of [...ROLE_LISTS, UPLOADERS_FIELD]) {
    project.set(
      field,
      getIds(project, field).filter((id) => id !== userId)
    );
  }
}

/** Добавить участника; false - он уже в проекте */
function addMember(project, userId, role, canUpload) {
  const isMember =
    project.getString('owner') === userId ||
    ROLE_LISTS.some((list) => getIds(project, list).includes(userId));

  if (isMember) {
    return false;
  }

  const roleList = `${role}s`;
  project.set(roleList, [...getIds(project, roleList), userId]);

  if (canUpload && UPLOAD_CHOICE_LISTS.includes(roleList)) {
    project.set(UPLOADERS_FIELD, [...getIds(project, UPLOADERS_FIELD), userId]);
  }

  return true;
}

module.exports = {
  ROLE_LISTS,
  validateRoles,
  checkIsUploadersSent,
  syncUploaders,
  rememberPeople,
  checkCanUpload,
  checkCanUploadAnywhere,
  addMember,
  removeMember,
};
