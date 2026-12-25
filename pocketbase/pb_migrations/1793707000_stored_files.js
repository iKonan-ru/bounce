/// <reference path="../pb_data/types.d.ts" />

// Кто сколько места занял файлами (pb_hooks/lib/storage.js): строка на каждый загруженный файл.
// Коллекция закрыта для запросов, её ведёт сервер. Кто загрузил прежние файлы, известно не всегда:
// обложки и аудио песен и видео записываются на владельца проекта.

/** Коллекции с файлами: чьими считать уже загруженные */
const OWNERS = {
  users: (app, record) => record.id,
  projects: (app, record) => record.getString('owner'),
  songs: getProjectOwner,
  videos: getProjectOwner,
  notes: (app, record) => record.getString('author'),
  video_posts: (app, record) => record.getString('author'),
};

/** Владелец проекта записи */
function getProjectOwner(app, record) {
  return app
    .findRecordById('projects', record.getString('project'))
    .getString('owner');
}

/** Размер файла; самого файла нет - null */
function getSize(filesystem, key) {
  try {
    return filesystem.attributes(key).size;
  } catch (_error) {
    return null;
  }
}

/** Записать файлы одной записи */
function countFiles(app, filesystem, storedFiles, record, owner) {
  const collection = record.collection();
  for (const field of collection.fields) {
    if (field.type() !== 'file') {
      continue;
    }

    for (const file of record.getStringSlice(field.getName())) {
      const size = getSize(filesystem, `${record.baseFilesPath()}/${file}`);

      if (size !== null) {
        const row = new Record(storedFiles);
        row.set('user', owner);
        row.set('collection', collection.name);
        row.set('record', record.id);
        row.set('file', file);
        row.set('size', size);
        app.save(row);
      }
    }
  }
}

migrate(
  (app) => {
    const storedFiles = new Collection({
      type: 'base',
      name: 'stored_files',
      fields: [
        // необязательная: удалили человека - файлы остаются в проекте и уже ни на кого не считаются
        {
          name: 'user',
          type: 'relation',
          collectionId: app.findCollectionByNameOrId('users').id,
          maxSelect: 1,
        },
        { name: 'collection', type: 'text', required: true },
        { name: 'record', type: 'text', required: true },
        { name: 'file', type: 'text', required: true },
        { name: 'size', type: 'number', onlyInt: true, min: 0 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
      ],
      indexes: [
        'CREATE INDEX idx_stored_files_user ON stored_files (user)',
        'CREATE UNIQUE INDEX idx_stored_files_file ON stored_files (file, record)',
      ],
    });
    app.save(storedFiles);

    const filesystem = app.newFilesystem();
    try {
      for (const name of Object.keys(OWNERS)) {
        for (const record of app.findAllRecords(name)) {
          countFiles(
            app,
            filesystem,
            storedFiles,
            record,
            OWNERS[name](app, record)
          );
        }
      }
    } finally {
      filesystem.close();
    }
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('stored_files'));
  }
);
