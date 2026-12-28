// Блокировка и удаление учётной записи, передача проекта (pb_hooks/accounts.pb.js).

/** Подпись под записями удалённого человека */
const DELETED_NAME = 'Удалённый пользователь';

/** Коллекции, где у записи обязательно есть автор: пока они есть, остаётся и подпись */
const AUTHORED = ['notes', 'tasks', 'posts', 'video_posts', 'events'];

/** Поле проекта, которое помнит и ушедших: из него удалённого не убирают, чтобы подпись была видна */
const PEOPLE_FIELD = 'people';

/** Администратор с подключённой 2FA */
function checkIsAdmin(user) {
  return user.getBool('is_admin') && user.getBool('totp_enabled');
}

/** Удалить человека могут администратор и тот, кто его добавил или пригласил */
function checkCanRemove(actor, user) {
  const isInviter =
    user.getString('invited_by') === actor.id && !user.getBool('is_admin');
  const { checkIsConfirmed } = require(`${__hooks}/lib/access.js`);

  return (
    actor.id !== user.id &&
    checkIsConfirmed(actor) &&
    (checkIsAdmin(actor) || isInviter)
  );
}

/** Человек из адреса запроса; чужой или уже удалённый - отказ */
function getUser(event, app) {
  const user = app.findRecordById('users', event.request.pathValue('id'));

  if (user.getBool('deleted') || !checkCanRemove(event.auth, user)) {
    throw new ForbiddenError(
      'Это может администратор или тот, кто пригласил человека.'
    );
  }

  return user;
}

/** Проекты человека */
function findOwnProjects(app, userId) {
  return app.findRecordsByFilter('projects', 'owner = {:owner}', 'name', 0, 0, {
    owner: userId,
  });
}

/** Участники, которым можно передать проект, по порядку ролей */
function findSuccessors(app, project) {
  const { ROLE_LISTS } = require(`${__hooks}/lib/roles.js`);
  const ids = ROLE_LISTS.flatMap((list) =>
    Array.from(project.getStringSlice(list))
  );

  return app
    .findRecordsByIds('users', ids)
    .filter((user) => user && !user.getBool('disabled'))
    .sort((one, two) => ids.indexOf(one.id) - ids.indexOf(two.id));
}

/** Свои проекты человека: администратору - с участниками, пригласившему - только есть ли они */
function describeProjects(event) {
  const user = getUser(event, event.app);
  const own = findOwnProjects(event.app, user.id);
  const projects = [];

  if (checkIsAdmin(event.auth)) {
    for (const project of own) {
      projects.push({
        id: project.id,
        name: project.getString('name'),
        people: findSuccessors(event.app, project).map((person) => ({
          id: person.id,
          name: person.getString('name'),
        })),
      });
    }
  }

  return { has_projects: own.length > 0, projects };
}

/** Передать проект участнику; прежний владелец остаётся редактором */
function transferProject(app, project, ownerId) {
  const roles = require(`${__hooks}/lib/roles.js`);
  const canOwn = findSuccessors(app, project).some(
    (person) => person.id === ownerId
  );

  if (!canOwn) {
    throw new BadRequestError('Новый владелец - только участник проекта.');
  }

  const previousId = project.getString('owner');
  roles.removeMember(project, ownerId);
  project.set('owner', ownerId);
  roles.addMember(project, previousId, 'editor', false);
  app.save(project);
}

/** Владелец передаёт свой проект */
function changeOwner(event) {
  const { checkIsConfirmed } = require(`${__hooks}/lib/access.js`);
  const project = event.app.findRecordById(
    'projects',
    event.request.pathValue('id')
  );
  const isOwner = project.getString('owner') === event.auth.id;

  if (!isOwner || !checkIsConfirmed(event.auth)) {
    throw new ForbiddenError('Передать проект может только его владелец.');
  }

  transferProject(
    event.app,
    project,
    String(event.requestInfo().body.owner || '')
  );

  return { ok: true };
}

/** Решения по проектам из запроса: id проекта - id нового владельца или null */
function getChoices(event) {
  return JSON.parse(JSON.stringify(event.requestInfo().body.projects || {}));
}

/** Закрыть вход; проекты можно сразу передать, непереданные остаются за человеком */
function block(event) {
  const choices = getChoices(event);

  event.app.runInTransaction((app) => {
    const user = getUser(event, app);

    if (!checkIsAdmin(event.auth)) {
      throw new ForbiddenError('Блокирует администратор.');
    }

    for (const project of findOwnProjects(app, user.id)) {
      if (choices[project.id]) {
        transferProject(app, project, choices[project.id]);
      }
    }

    user.set('disabled', true);
    user.refreshTokenKey();
    app.save(user);
  });

  return { ok: true };
}

/** Передать или удалить проекты человека; без решения по каждому - отказ */
function settleProjects(app, user, isAdmin, choices) {
  const projects = findOwnProjects(app, user.id);

  if (projects.length > 0 && !isAdmin) {
    throw new BadRequestError(
      'У человека есть свои проекты: удалить его может администратор.'
    );
  }

  for (const project of projects) {
    const choice = choices[project.id];

    if (choice === undefined) {
      throw new BadRequestError(
        `Решите, что делать с проектом "${project.getString('name')}".`
      );
    }

    if (choice === null) {
      app.delete(project);
    } else {
      transferProject(app, project, choice);
    }
  }
}

/** Удалить записи, подходящие под условие; {:id} - удаляемый человек */
function deleteRecords(app, collection, filter, userId) {
  const records = app.findRecordsByFilter(collection, filter, '', 0, 0, {
    id: userId,
  });
  for (const record of records) {
    app.delete(record);
  }
}

/** Убрать человека из ролей, исполнителей, получателей и других необязательных связей */
function clearRelations(app, user) {
  const usersId = user.collection().id;
  for (const collection of app.findAllCollections('base', 'auth')) {
    const names = [];
    for (const field of collection.fields) {
      const isLink =
        field.type() === 'relation' &&
        field.collectionId === usersId &&
        !field.required;

      if (isLink && field.getName() !== PEOPLE_FIELD) {
        names.push(field.getName());
      }
    }

    for (const name of names) {
      const records = app.findRecordsByFilter(
        collection.name,
        `${name}.id ?= {:id}`,
        '',
        0,
        0,
        { id: user.id }
      );
      for (const record of records) {
        record.set(`${name}-`, user.id);
        app.saveNoValidate(record);
      }
    }
  }
}

/** Остались записи, где человек - автор */
function checkHasRecords(app, userId) {
  return AUTHORED.some(
    (name) =>
      app.findRecordsByFilter(name, 'author = {:id}', '', 1, 0, { id: userId })
        .length > 0
  );
}

/** Стереть всё личное, оставив подпись под записями */
function eraseUser(app, user) {
  user.set('name', DELETED_NAME);
  user.set('username', `deleted-${user.id}`);
  user.set('email', '');
  user.set('avatar', '');
  user.set('is_admin', false);
  user.set('can_create_projects', false);
  user.set('invited_by', '');
  user.set('disabled', true);
  user.set('deleted', true);
  require(`${__hooks}/lib/admin.js`).clearTotp(user);
  user.setRandomPassword();
  app.save(user);
}

/**
 * Удалить учётную запись насовсем
 *
 * Личное (видное только ему) удаляется. Видное другим остаётся с подписью "Удалённый
 * пользователь", а заметки и их файлы - если не выбрано удалить и их
 */
function remove(event) {
  const choices = getChoices(event);
  const shouldDeleteNotes = event.requestInfo().body.delete_notes === true;

  event.app.runInTransaction((app) => {
    const user = getUser(event, app);
    settleProjects(app, user, checkIsAdmin(event.auth), choices);
    deleteRecords(
      app,
      'notes',
      shouldDeleteNotes
        ? 'author = {:id}'
        : 'author = {:id} && (visibility = "private" || project = "")',
      user.id
    );
    deleteRecords(app, 'tasks', 'author = {:id} && project = ""', user.id);
    deleteRecords(
      app,
      'access_links',
      'author = {:id} || user = {:id}',
      user.id
    );
    deleteRecords(app, 'project_layouts', 'user = {:id}', user.id);
    clearRelations(app, user);

    // связи менялись отдельно от этой записи: дальше - её свежая копия
    const fresh = app.findRecordById('users', user.id);

    if (checkHasRecords(app, user.id)) {
      eraseUser(app, fresh);
    } else {
      app.delete(fresh);
    }
  });

  return { ok: true };
}

module.exports = { describeProjects, changeOwner, block, remove };
