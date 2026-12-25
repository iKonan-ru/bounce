/// <reference path="../pb_data/types.d.ts" />

// Место на диске (lib/storage.js): у каждого свой предел на загруженные файлы, а когда на сервере
// мало места, не принимаются никакие новые файлы. Тексты и отметки сохраняются всегда.
//
//   GET /api/bounce/storage -> { free, is_full, users }   кто сколько занял; для администратора

onRecordCreateRequest(
  (event) => require(`${__hooks}/lib/storage.js`).saveWithFiles(event),
  'users',
  'projects',
  'songs',
  'videos',
  'notes',
  'video_posts'
);

onRecordUpdateRequest(
  (event) => require(`${__hooks}/lib/storage.js`).saveWithFiles(event),
  'users',
  'projects',
  'songs',
  'videos',
  'notes',
  'video_posts'
);

onRecordUpdate(
  (event) => require(`${__hooks}/lib/storage.js`).releaseReplaced(event),
  'users',
  'projects',
  'songs',
  'videos',
  'notes',
  'video_posts'
);

onRecordDelete(
  (event) => require(`${__hooks}/lib/storage.js`).releaseDeleted(event),
  'users',
  'projects',
  'songs',
  'videos',
  'notes',
  'video_posts'
);

cronAdd('bounce-storage', '30 4 * * *', () => {
  require(`${__hooks}/lib/storage.js`).releaseStale($app);
});

routerAdd(
  'GET',
  '/api/bounce/storage',
  (event) => {
    require(`${__hooks}/lib/backup.js`).requireAdmin(event.app, event.auth.id);

    return event.json(
      200,
      require(`${__hooks}/lib/storage.js`).describeStorage(event.app)
    );
  },
  $apis.requireAuth('users')
);
