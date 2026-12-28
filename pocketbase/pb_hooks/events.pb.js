/// <reference path="../pb_data/types.d.ts" />

// Календарь проекта: поля события, повторы и участники (lib/events.js, расчёт дней - lib/recurrence.js).
//
//   POST /api/bounce/events/{id}/change  изменить или удалить повторяющееся событие: один день или
//                                        этот и все следующие

onRecordCreateRequest((event) => {
  event.record.set('skipped', []);
  require(`${__hooks}/lib/events.js`).validate(event.app, event.record, []);

  return event.next();
}, 'events');

onRecordUpdateRequest((event) => {
  const events = require(`${__hooks}/lib/events.js`);
  events.requireSingle(event.record);
  event.record.set('skipped', []);
  events.validate(
    event.app,
    event.record,
    Array.from(event.record.original().getStringSlice('participants'))
  );

  return event.next();
}, 'events');

onRecordDeleteRequest((event) => {
  const events = require(`${__hooks}/lib/events.js`);
  events.getProject(event.app, event.record);
  events.requireSingle(event.record);

  return event.next();
}, 'events');

routerAdd(
  'POST',
  '/api/bounce/events/{id}/change',
  (event) => event.json(200, require(`${__hooks}/lib/events.js`).change(event)),
  $apis.requireAuth('users')
);
