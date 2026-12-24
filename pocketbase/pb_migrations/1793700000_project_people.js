/// <reference path="../pb_data/types.d.ts" />

// Человека видят он сам, администратор и участники общих с ним проектов. Раньше список
// пользователей целиком получал любой вошедший.
//
// projects.people - все, кто в проекте сейчас или был раньше (pb_hooks/roles.pb.js): имя автора
// заметки или исполнителя остаётся видно участникам и после его ухода. Доступа к проекту поле не
// даёт: его по-прежнему определяют владелец и списки ролей.

/** Списки участников проекта по ролям */
const ROLE_LISTS = ['editors', 'contributors', 'commenters', 'viewers'];

/** Больше людей проекту не запомнить */
const PEOPLE_MAX = 1000;

/** Кто смотрит - участник проекта, а человек из записи в этом проекте есть или был */
const SHARED_PROJECT = `((${[
  '@collection.projects:shared.owner ?= @request.auth.id',
  ...ROLE_LISTS.map(
    (list) => `@collection.projects:shared.${list}.id ?= @request.auth.id`
  ),
].join(' || ')}) && @collection.projects:shared.people.id ?= id)`;

/** Дополнение к правилу чтения пользователей */
const VISIBLE = ` && (id = @request.auth.id || @request.auth.is_admin = true || ${SHARED_PROJECT})`;

/** Кто уже связан с проектами: участники, авторы и исполнители */
const PEOPLE_SQL = [
  'SELECT id AS project, owner AS person FROM projects',
  ...ROLE_LISTS.map(
    (list) =>
      `SELECT projects.id, item.value FROM projects, json_each(projects.${list}) AS item`
  ),
  ...['notes', 'tasks', 'posts', 'video_posts'].map(
    (name) => `SELECT project, author FROM ${name}`
  ),
  ...['tasks', 'posts', 'video_posts', 'other_stages'].map(
    (name) =>
      `SELECT ${name}.project, item.value FROM ${name}, json_each(CASE WHEN json_valid(${name}.assignees) THEN ${name}.assignees ELSE json_array(${name}.assignees) END) AS item`
  ),
  'SELECT songs.project, item.value FROM song_stages JOIN songs ON songs.id = song_stages.song, json_each(song_stages.assignees) AS item',
  'SELECT videos.project, item.value FROM video_stages JOIN videos ON videos.id = video_stages.video, json_each(video_stages.assignees) AS item',
].join(' UNION ');

/** Записать в каждый проект всех, кто с ним уже связан */
const FILL_PEOPLE_SQL = `
  UPDATE projects SET people = (
    SELECT json_group_array(links.person)
    FROM (${PEOPLE_SQL}) AS links
    JOIN users ON users.id = links.person
    WHERE links.project = projects.id
  )`;

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    const projects = app.findCollectionByNameOrId('projects');
    projects.fields.add(
      new Field({
        name: 'people',
        type: 'relation',
        collectionId: users.id,
        maxSelect: PEOPLE_MAX,
        hidden: true,
      })
    );
    app.save(projects);
    app.db().newQuery(FILL_PEOPLE_SQL).execute();

    users.listRule = `${users.listRule}${VISIBLE}`;
    users.viewRule = `${users.viewRule}${VISIBLE}`;
    app.save(users);
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.listRule = users.listRule.replace(VISIBLE, '');
    users.viewRule = users.viewRule.replace(VISIBLE, '');
    app.save(users);

    const projects = app.findCollectionByNameOrId('projects');
    projects.fields.removeByName('people');
    app.save(projects);
  }
);
