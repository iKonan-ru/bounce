/// <reference path="../pb_data/types.d.ts" />

// Календарь проекта: поля события, повторы и участники (lib/events.js, расчёт дней - lib/recurrence.js).
//
//   POST /api/bounce/events/{id}/change  изменить или удалить повторяющееся событие: один день или
//                                        этот и все следующие
//   POST /api/bounce/events/{id}/mute    { muted } - не напоминать об этом событии мне
//   GET  /api/bounce/projects/{id}/unreachable  { users } - у кого уведомления не включены
//
// О новом событии, переносе и отмене сообщает lib/event-messages.js, напоминает lib/reminders.js.

onRecordCreateRequest((event) => {
  event.record.set('skipped', []);
  require(`${__hooks}/lib/events.js`).validate(event.app, event.record, []);
  const result = event.next();
  require(`${__hooks}/lib/event-messages.js`).announce(
    event,
    null,
    event.record
  );

  return result;
}, 'events');

onRecordUpdateRequest((event) => {
  const events = require(`${__hooks}/lib/events.js`);
  events.requireSingle(event.record);
  const before = event.record.original();
  event.record.set('skipped', []);
  events.validate(
    event.app,
    event.record,
    Array.from(before.getStringSlice('participants'))
  );
  const result = event.next();
  require(`${__hooks}/lib/event-messages.js`).announce(
    event,
    before,
    event.record
  );

  return result;
}, 'events');

onRecordDeleteRequest((event) => {
  const events = require(`${__hooks}/lib/events.js`);
  events.getProject(event.app, event.record);
  events.requireSingle(event.record);
  const result = event.next();
  require(`${__hooks}/lib/event-messages.js`).announce(
    event,
    event.record,
    null
  );

  return result;
}, 'events');

// Любое сохранение события, в том числе "этот и все следующие", пересчитывает, когда напомнить
onRecordCreate((event) => {
  require(`${__hooks}/lib/reminders.js`).schedule(event.record);
  event.next();
}, 'events');

onRecordUpdate((event) => {
  require(`${__hooks}/lib/reminders.js`).schedule(event.record);
  event.next();
}, 'events');

routerAdd(
  'POST',
  '/api/bounce/events/{id}/change',
  (event) => event.json(200, require(`${__hooks}/lib/events.js`).change(event)),
  $apis.requireAuth('users')
);

routerAdd(
  'POST',
  '/api/bounce/events/{id}/mute',
  (event) => event.json(200, require(`${__hooks}/lib/events.js`).mute(event)),
  $apis.requireAuth('users')
);

routerAdd(
  'GET',
  '/api/bounce/projects/{id}/unreachable',
  (event) =>
    event.json(200, require(`${__hooks}/lib/events.js`).getUnreachable(event)),
  $apis.requireAuth('users')
);
