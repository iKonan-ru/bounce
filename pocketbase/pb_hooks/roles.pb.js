/// <reference path="../pb_data/types.d.ts" />

// Роли в проекте: человек не может быть в проекте сразу редактором и наблюдателем. Право загружать
// файлы следует за ролью, а people помнит и ушедших участников (pb_hooks/lib/roles.js).

onRecordCreateRequest((event) => {
  const roles = require(`${__hooks}/lib/roles.js`);
  roles.validateRoles(event.record);
  roles.syncUploaders(event.record, roles.checkIsUploadersSent(event));

  return event.next();
}, 'projects');

onRecordUpdateRequest((event) => {
  const roles = require(`${__hooks}/lib/roles.js`);
  roles.validateRoles(event.record);
  roles.syncUploaders(event.record, roles.checkIsUploadersSent(event));

  return event.next();
}, 'projects');

onRecordCreate((event) => {
  require(`${__hooks}/lib/roles.js`).rememberPeople(event.app, event.record);

  return event.next();
}, 'projects');

onRecordUpdate((event) => {
  require(`${__hooks}/lib/roles.js`).rememberPeople(event.app, event.record);

  return event.next();
}, 'projects');
