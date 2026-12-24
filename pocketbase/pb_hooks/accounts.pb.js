/// <reference path="../pb_data/types.d.ts" />

// Блокировка и удаление учётной записи, передача проекта (lib/accounts.js).
//
//   POST /api/bounce/users/{id}/projects  -> { has_projects, projects: [{ id, name, people }] }
//   POST /api/bounce/users/{id}/block     { projects }                администратор
//   POST /api/bounce/users/{id}/remove    { projects, delete_notes }  администратор и пригласивший
//   POST /api/bounce/projects/{id}/owner  { owner }                   владелец проекта
//
// projects - решения по проектам человека: { id проекта: id нового владельца }; null - удалить
// проект (только вместе с человеком). Решает администратор: чужих проектов он при этом не видит,
// только названия и участников.

routerAdd(
  'POST',
  '/api/bounce/users/{id}/projects',
  (event) =>
    event.json(
      200,
      require(`${__hooks}/lib/accounts.js`).describeProjects(event)
    ),
  $apis.requireAuth('users')
);

routerAdd(
  'POST',
  '/api/bounce/users/{id}/block',
  (event) =>
    event.json(200, require(`${__hooks}/lib/accounts.js`).block(event)),
  $apis.requireAuth('users')
);

routerAdd(
  'POST',
  '/api/bounce/users/{id}/remove',
  (event) =>
    event.json(200, require(`${__hooks}/lib/accounts.js`).remove(event)),
  $apis.requireAuth('users')
);

routerAdd(
  'POST',
  '/api/bounce/projects/{id}/owner',
  (event) =>
    event.json(200, require(`${__hooks}/lib/accounts.js`).changeOwner(event)),
  $apis.requireAuth('users')
);
