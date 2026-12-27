/// <reference path="../pb_data/types.d.ts" />

// Заметки: песня, которая выросла из заметки, - из того же проекта; вложения и их имена.

onRecordCreateRequest((event) => {
  require(`${__hooks}/lib/notes.js`).validateFiles(event);
  require(`${__hooks}/lib/notes.js`).validateBecameSong(
    event.app,
    event.record
  );

  return event.next();
}, 'notes');

onRecordUpdateRequest((event) => {
  require(`${__hooks}/lib/notes.js`).validateFiles(event);
  require(`${__hooks}/lib/notes.js`).validateBecameSong(
    event.app,
    event.record
  );

  return event.next();
}, 'notes');

onFileDownloadRequest((event) => {
  require(`${__hooks}/lib/notes.js`).nameDownload(event);

  return event.next();
}, 'notes');
