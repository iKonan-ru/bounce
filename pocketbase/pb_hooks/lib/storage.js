// Место на диске: сколько занял каждый и сколько осталось на сервере (pb_hooks/storage.pb.js).

const BYTES_IN_MEGABYTE = 1024 * 1024;
const BYTES_IN_GIGABYTE = 1024 * BYTES_IN_MEGABYTE;

/** Место для файлов тех, кто может создавать проекты, и администраторов */
const CREATOR_LIMIT = 2 * BYTES_IN_GIGABYTE;

/** Место для файлов остальных */
const USER_LIMIT = BYTES_IN_GIGABYTE;

/** Сколько остаётся свободным, пока собирается или загружается резервная копия */
const BACKUP_RESERVE = 500 * BYTES_IN_MEGABYTE;

/** Папки данных, которые в копию не входят */
const NOT_IN_BACKUP = ['backups', '.pb_temp_to_delete'];

/** Учёт: строка на каждый загруженный файл */
const STORED_FILES = 'stored_files';

/** Id записи PocketBase */
const ID_LENGTH = 15;
const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/** Размер для сообщения: "940 МБ" или "1,5 ГБ" */
function getSizeLabel(bytes) {
  if (bytes < BYTES_IN_GIGABYTE) {
    return `${Math.ceil(bytes / BYTES_IN_MEGABYTE)} МБ`;
  }

  const gigabytes = (bytes / BYTES_IN_GIGABYTE).toFixed(1);

  return `${gigabytes.replace('.0', '').replace('.', ',')} ГБ`;
}

/** Сколько места положено человеку */
function getLimit(user) {
  const isCreator =
    user.getBool('is_admin') || user.getBool('can_create_projects');

  return isCreator ? CREATOR_LIMIT : USER_LIMIT;
}

/** Занято файлами, которые загрузил человек */
function getUsedBytes(app, userId) {
  const result = new DynamicModel({ total: 0 });
  app
    .db()
    .newQuery(
      `SELECT COALESCE(SUM(size), 0) AS total FROM ${STORED_FILES} WHERE user = {:user}`
    )
    .bind({ user: userId })
    .one(result);

  return result.total;
}

/** Свободно на диске с данными */
function getFreeBytes(app) {
  // полный путь: переменная PATH у сервера бывает пустой
  const output = toString($os.cmd('/bin/df', '-Pk', app.dataDir()).output());
  const [, , , freeKilobytes] = output.trim().split('\n').pop().split(/\s+/);

  return Number(freeKilobytes) * 1024;
}

/** Запас на диске, который файлы не занимают; 0 - не проверять (deploy/compose.yml) */
function getReservedBytes() {
  return Number($os.getenv('MIN_FREE_MB') || 0) * BYTES_IN_MEGABYTE;
}

/** Отказ, если новые файлы съедят запас: без него не сохранятся и тексты */
function validateFreeSpace(app, bytes) {
  const reserved = getReservedBytes();

  if (reserved > 0 && getFreeBytes(app) - bytes < reserved) {
    throw new BadRequestError(
      'На сервере заканчивается место, новые файлы пока не принимаются. Сообщите администратору.'
    );
  }
}

/** Объём данных, которые войдут в резервную копию */
function getDataBytes(app) {
  const paths = Array.from($os.readDir(app.dataDir()))
    .map((entry) => entry.name())
    .filter((name) => !NOT_IN_BACKUP.includes(name))
    .map((name) => `${app.dataDir()}/${name}`);
  const output = toString($os.cmd('/usr/bin/du', '-sk', ...paths).output());
  const kilobytes = output
    .trim()
    .split('\n')
    .reduce((total, line) => total + Number(line.split(/\s+/)[0]), 0);

  return kilobytes * 1024;
}

/**
 * Отказ, если для резервной копии не хватит места: заполненный диск остановил бы сервер
 *
 * Копия на время занимает место дважды: при сборке и загрузке - временный файл и сама копия, при
 * восстановлении - копия и распакованные данные
 */
function validateBackupSpace(app, bytes) {
  const needed = bytes * 2 + BACKUP_RESERVE;
  const free = getFreeBytes(app);

  if (free < needed) {
    throw new BadRequestError(
      `Для резервной копии не хватает места на сервере: нужно ${getSizeLabel(needed)}, свободно ${getSizeLabel(free)}.`
    );
  }
}

/** Отказ, если новые файлы не помещаются в место человека */
function validateLimit(app, user, bytes) {
  const used = getUsedBytes(app, user.id);
  const limit = getLimit(user);

  if (used + bytes > limit) {
    throw new BadRequestError(
      `Для ваших файлов не хватает места: занято ${getSizeLabel(used)} из ${getSizeLabel(limit)}. Удалите ненужные файлы и попробуйте снова.`
    );
  }
}

/** Имена файловых полей записи */
function getFileFields(record) {
  const names = [];
  for (const field of record.collection().fields) {
    if (field.type() === 'file') {
      names.push(field.getName());
    }
  }

  return names;
}

/** Имена сохранённых файлов записи */
function getFileNames(record) {
  return getFileFields(record).flatMap((field) =>
    Array.from(record.getStringSlice(field))
  );
}

/** Файлы, которые добавляет запрос */
function getUploads(record) {
  return getFileFields(record).flatMap((field) =>
    Array.from(record.getUnsavedFiles(field))
  );
}

/** Строки учёта по условию */
function findRows(app, filter, params) {
  return app.findRecordsByFilter(STORED_FILES, filter, '', 0, 0, params);
}

/** Занять место под файлы запроса: проверка и запись вместе, чтобы две загрузки не заняли одно место */
function reserve(app, user, record, uploads) {
  const bytes = uploads.reduce((total, file) => total + file.size, 0);
  app.runInTransaction((transaction) => {
    validateLimit(transaction, user, bytes);
    const collection = transaction.findCollectionByNameOrId(STORED_FILES);
    for (const file of uploads) {
      const row = new Record(collection);
      row.set('user', user.id);
      row.set('collection', record.collection().name);
      row.set('record', record.id);
      row.set('file', file.name);
      row.set('size', file.size);
      transaction.save(row);
    }
  });
}

/** Файлы, которые на самом деле есть у записи в базе; записи нет - пусто */
function findSavedNames(app, collection, recordId) {
  try {
    return getFileNames(app.findRecordById(collection, recordId));
  } catch (_error) {
    return [];
  }
}

/** Вернуть место за файлы, которые так и не сохранились */
function releaseUnsaved(app, rows) {
  for (const row of rows) {
    const names = findSavedNames(
      app,
      row.getString('collection'),
      row.getString('record')
    );

    if (!names.includes(row.getString('file'))) {
      app.delete(row);
    }
  }
}

/** Вернуть место за удалённые файлы записи */
function release(app, recordId, names) {
  for (const file of names) {
    const rows = findRows(app, 'record = {:record} && file = {:file}', {
      record: recordId,
      file,
    });
    for (const row of rows) {
      app.delete(row);
    }
  }
}

/** Создание или правка записи: новые файлы сначала занимают место того, кто их загружает */
function saveWithFiles(event) {
  const { app, auth, record } = event;
  const uploads = getUploads(record);

  if (uploads.length === 0 || !auth || event.hasSuperuserAuth()) {
    return event.next();
  }

  validateFreeSpace(app, 0);

  if (!record.id) {
    record.set(
      'id',
      $security.randomStringWithAlphabet(ID_LENGTH, ID_ALPHABET)
    );
  }

  reserve(app, auth, record, uploads);
  try {
    return event.next();
  } catch (error) {
    // ошибка не значит, что файлы не сохранились: связь могла оборваться уже на ответе
    const names = uploads.map((file) => file.name);
    const rows = findRows(app, 'record = {:record}', { record: record.id });
    releaseUnsaved(
      app,
      rows.filter((row) => names.includes(row.getString('file')))
    );
    throw error;
  }
}

/** Из записи убрали файлы - место возвращается */
function releaseReplaced(event) {
  const before = getFileNames(event.record.original());
  event.next();
  const after = getFileNames(event.record);
  release(
    event.app,
    event.record.id,
    before.filter((name) => !after.includes(name))
  );
}

/** Запись удалили вместе с файлами */
function releaseDeleted(event) {
  const names = getFileNames(event.record);
  event.next();
  release(event.app, event.record.id, names);
}

/** Сервер мог остановиться посреди сохранения: место за такие файлы возвращается раз в сутки */
function releaseStale(app) {
  releaseUnsaved(app, findRows(app, 'created < @yesterday', {}));
}

/** Место на сервере и у каждого человека, для администратора */
function describeStorage(app) {
  const totals = arrayOf(new DynamicModel({ user: '', total: 0 }));
  app
    .db()
    .newQuery(
      `SELECT user, SUM(size) AS total FROM ${STORED_FILES} GROUP BY user`
    )
    .all(totals);
  const used = {};
  for (const { user, total } of totals) {
    used[user] = total;
  }
  const users = {};
  for (const user of app.findAllRecords('users')) {
    users[user.id] = { used: used[user.id] || 0, limit: getLimit(user) };
  }
  const free = getFreeBytes(app);

  return { free, is_full: free < getReservedBytes(), users };
}

module.exports = {
  validateFreeSpace,
  getDataBytes,
  validateBackupSpace,
  validateLimit,
  saveWithFiles,
  releaseReplaced,
  releaseDeleted,
  releaseStale,
  describeStorage,
};
