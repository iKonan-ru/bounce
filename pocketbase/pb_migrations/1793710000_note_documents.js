/// <reference path="../pb_data/types.d.ts" />

// Документы в заметках: pdf, таблицы, тексты и другие (список расширений - pb_hooks/lib/notes.js).
// Исходные имена и размеры хранятся рядом: сервер оставляет в именах файлов только латиницу.

/** Один документ - до 100 МБ (то же в shared/constants/limits.ts) */
const DOCUMENT_MAX_BYTES = 100 * 1024 * 1024;

/** Документов в одной заметке */
const MAX_DOCUMENTS = 10;

/** Имена и размеры десяти документов */
const INFO_MAX_BYTES = 20000;

/** В правиле обновления: рядом с именами аудио перечислено то, что в чужой заметке не меняется */
const CONDITION_BEFORE = '@request.body.audio_names:changed = false';

/** То же вместе с документами */
const CONDITION_AFTER = `${CONDITION_BEFORE} && @request.body.files:changed = false && @request.body.file_info:changed = false`;

migrate(
  (app) => {
    const notes = app.findCollectionByNameOrId('notes');
    notes.fields.add(
      new Field({
        name: 'files',
        type: 'file',
        maxSelect: MAX_DOCUMENTS,
        maxSize: DOCUMENT_MAX_BYTES,
        protected: true,
      })
    );
    notes.fields.add(
      new Field({ name: 'file_info', type: 'json', maxSize: INFO_MAX_BYTES })
    );
    notes.updateRule = notes.updateRule
      .split(CONDITION_BEFORE)
      .join(CONDITION_AFTER);
    app.save(notes);
  },
  (app) => {
    const notes = app.findCollectionByNameOrId('notes');
    notes.updateRule = notes.updateRule
      .split(CONDITION_AFTER)
      .join(CONDITION_BEFORE);
    notes.fields.removeByName('files');
    notes.fields.removeByName('file_info');
    app.save(notes);
  }
);
