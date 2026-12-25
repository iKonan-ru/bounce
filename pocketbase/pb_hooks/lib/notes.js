// Заметки (pb_hooks/notes.pb.js).

/** Текст отказа: песня из другого проекта */
const WRONG_PROJECT_MESSAGE = 'Песня из другого проекта.';

/** Песня по id; нет такой - null */
function findSong(app, songId) {
  try {
    return app.findRecordById('songs', songId);
  } catch (_error) {
    return null;
  }
}

/**
 * "Стала песней" - только песня того же проекта, что и заметка
 *
 * Правило PocketBase этого не проверяет: при обновлении оно видит прежнее значение поля, а не
 * присланное. Прежнее значение не перепроверяется: песню могли удалить, и связь уже пуста
 */
function validateBecameSong(app, note) {
  const songId = note.getString('became_song');
  const isUnchanged = songId === note.original().getString('became_song');

  if (!songId || isUnchanged) {
    return;
  }

  const song = findSong(app, songId);

  if (song && song.getString('project') === note.getString('project')) {
    return;
  }

  throw new BadRequestError(WRONG_PROJECT_MESSAGE, {
    became_song: new ValidationError('wrong_project', WRONG_PROJECT_MESSAGE),
  });
}

/** Значение поля изменилось запросом */
function checkIsChanged(note, field) {
  return (
    JSON.stringify(note.get(field)) !==
    JSON.stringify(note.original().get(field))
  );
}

/** Все файлы, добавленные одним запросом, - не больше 300 МБ (то же в shared/constants/limits.ts) */
const UPLOAD_MAX_BYTES = 300 * 1024 * 1024;

/** Файлы одной заметки вместе не больше предела */
function validateUploadSize(note) {
  let total = 0;
  for (const field of ['images', 'audio']) {
    for (const file of note.getUploadedFiles(field)) {
      total += file.size;
    }
  }

  if (total > UPLOAD_MAX_BYTES) {
    throw new BadRequestError('Файлы заметки вместе больше 300 МБ.');
  }
}

/**
 * Без права загружать файлы - только текст, даже при прямом запросе или старом клиенте
 *
 * "Стала песней" тому, у кого только просмотр и заметки, не меняется и с этим правом
 */
function validateFiles(event) {
  if (!event.auth || event.hasSuperuserAuth()) {
    return;
  }

  const note = event.record;
  validateUploadSize(note);

  if (!note.getString('project')) {
    return;
  }

  const project = event.app.findRecordById(
    'projects',
    note.getString('project')
  );
  let isCommenter = false;
  for (const userId of project.getStringSlice('commenters')) {
    isCommenter = isCommenter || userId === event.auth.id;
  }

  if (isCommenter && checkIsChanged(note, 'became_song')) {
    throw new BadRequestError('С этим доступом песню из заметки не создать.');
  }

  const roles = require(`${__hooks}/lib/roles.js`);

  if (roles.checkCanUpload(project, event.auth.id)) {
    return;
  }

  const hasUpload = ['images', 'audio'].some(
    (field) => note.getUploadedFiles(field).length > 0
  );
  const hasChangedFiles = ['images', 'audio', 'audio_names'].some((field) =>
    checkIsChanged(note, field)
  );

  if (hasUpload || hasChangedFiles) {
    throw new BadRequestError(
      'С этим доступом можно менять только текст заметки, без файлов.'
    );
  }

  const isTextChanged =
    note.isNew() ||
    note.getString('text') !== note.original().getString('text');
  // заметка с файлами, добавленными раньше, может остаться без текста
  const hasFiles = ['images', 'audio'].some(
    (field) => note.getStringSlice(field).length > 0
  );

  if (isTextChanged && !hasFiles && !note.getString('text').trim()) {
    throw new BadRequestError('Напишите текст заметки.');
  }
}

module.exports = { validateBecameSong, validateFiles };
