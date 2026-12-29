/// <reference path="../pb_data/types.d.ts" />

// Push-уведомления: человека назначили или упомянули (lib/push.js), новое событие календаря, перенос,
// отмена и напоминания (events.pb.js, lib/reminders.js).
//
//   GET  /api/bounce/push/key     -> { key }   открытый ключ сервера для подписки браузера
//   POST /api/bounce/push/device  подписка этого устройства (PushSubscription.toJSON())
//   POST /api/bounce/push/send    отправить свои упоминания сразу, не дожидаясь расписания

onRecordCreateRequest(
  (event) => require(`${__hooks}/lib/push.js`).watch(event),
  'notes',
  'tasks',
  'posts',
  'video_posts',
  'song_stages',
  'video_stages',
  'other_stages'
);

onRecordUpdateRequest(
  (event) => require(`${__hooks}/lib/push.js`).watch(event),
  'notes',
  'tasks',
  'posts',
  'video_posts',
  'song_stages',
  'video_stages',
  'other_stages'
);

// Сменился пароль, человека заблокировали или удалили: прежние входы закрыты, и уведомления на тех
// устройствах тоже. Своё устройство приложение подключит заново само (shared/api/push.ts)
onRecordUpdate((event) => {
  const before = event.record.original().tokenKey();
  event.next();

  if (event.record.tokenKey() !== before) {
    require(`${__hooks}/lib/push.js`).forgetDevices(event.app, event.record.id);
  }
}, 'users');

routerAdd(
  'GET',
  '/api/bounce/push/key',
  (event) =>
    event.json(200, {
      key: require(`${__hooks}/lib/push.js`)
        .getKeys(event.app)
        .getString('public_key'),
    }),
  $apis.requireAuth('users')
);

routerAdd(
  'POST',
  '/api/bounce/push/device',
  (event) =>
    event.json(200, require(`${__hooks}/lib/push.js`).saveDevice(event)),
  $apis.requireAuth('users')
);

routerAdd(
  'POST',
  '/api/bounce/push/send',
  (event) => {
    require(`${__hooks}/lib/push.js`).sendMentions(event.app, event.auth.id);

    return event.json(200, { ok: true });
  },
  $apis.requireAuth('users')
);

cronAdd('bounce-push', '* * * * *', () => {
  // напоминания первыми: они ко времени
  require(`${__hooks}/lib/reminders.js`).sendDue($app);
  require(`${__hooks}/lib/push.js`).sendDue($app);
});
