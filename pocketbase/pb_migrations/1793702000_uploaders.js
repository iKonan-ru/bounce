/// <reference path="../pb_data/types.d.ts" />

// Загрузка файлов - отдельное право участника (projects.uploaders). Владелец и редакторы загружают
// всегда, наблюдатели - никогда, исполнителям и тем, кто пишет заметки, право даёт владелец.
// Проверяют хуки: pb_hooks/lib/roles.js. У нынешних исполнителей право остаётся.

migrate(
  (app) => {
    const projects = app.findCollectionByNameOrId('projects');
    projects.fields.add(
      new Field({
        name: 'uploaders',
        type: 'relation',
        collectionId: app.findCollectionByNameOrId('users').id,
        maxSelect: 100,
      })
    );
    app.save(projects);
    app.db().newQuery('UPDATE projects SET uploaders = contributors').execute();
  },
  (app) => {
    const projects = app.findCollectionByNameOrId('projects');
    projects.fields.removeByName('uploaders');
    app.save(projects);
  }
);
