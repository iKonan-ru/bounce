// Кого и о чём известить (pb_hooks/push.pb.js): назначили, упомянули, новое событие календаря, его
// перенос и отмена (тексты о событиях - event-messages.js, напоминания - reminders.js).
//
// При сохранении записи событие только ложится в очередь (push_events), отправляет его расписание
// раз в минуту: назначения подряд успевают собраться в одно уведомление, а случайное - отмениться.
// Перед отправкой всё проверяется заново: запись на месте, человек ещё назначен или упомянут и по
// прежнему её видит.

/** Упоминание @логин: то же, что в shared/constants/mentions.ts */
const MENTION_RE = /@([a-z0-9][a-z0-9_.-]{1,30}[a-z0-9])/g;

/** Символ перед "@", с которым это не упоминание: часть слова или почты */
const WORD_BEFORE_MENTION_RE = /[\p{L}\p{N}_.@-]/u;

/** Службы уведомлений браузеров: на другие адреса сервер запросов не шлёт */
const PUSH_HOST_RE =
  /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)+(push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com))\//;

/** Ключи устройства: точка P-256 (65 байт) и секрет (16 байт) в base64url */
const DEVICE_KEY_RE = /^[A-Za-z0-9_-]{87}=?$/;
const DEVICE_SECRET_RE = /^[A-Za-z0-9_-]{22}(==)?$/;

/** Устройств с уведомлениями у одного человека: на каждое сервер шлёт отдельный запрос */
const DEVICES_MAX = 10;

/** Назначения собираются, пока после последнего не пройдёт столько, мс */
const QUIET_MS = 40 * 1000;

/** Но не дольше этого от первого, мс */
const MAX_WAIT_MS = 5 * 60 * 1000;

/** Сколько символов заметки или дела показать */
const TEXT_MAX = 120;

/** Разметка заметок (shared/utils/markup.ts): на экране телефона остаётся только текст */
const MARKUP_RES = [
  /\[([^\]\n]+)\]\([^)\s]+\)/g,
  /`([^`\n]+)`/g,
  /\*\*(\S|\S[^]*?\S)\*\*/g,
  /__(\S|\S[^]*?\S)__/g,
  /~~(\S|\S[^]*?\S)~~/g,
  /(?<![\p{L}\p{N}])\*([^\s*]|[^\s*][^*\n]*?[^\s*])\*(?![\p{L}\p{N}])/gu,
];

/** Статусы, с которыми дело уже сделано */
const DONE_STATUSES = ['done', 'published'];

/** Ответы службы: устройства больше нет или оно подписано на прежний ключ сервера */
const GONE_STATUSES = [403, 404, 410];

/** Месяцы в подписи даты */
const MONTHS = [
  'янв.',
  'февр.',
  'мар.',
  'апр.',
  'мая',
  'июн.',
  'июл.',
  'авг.',
  'сент.',
  'окт.',
  'нояб.',
  'дек.',
];

/** К чему относится запись: поле связи и коллекция */
const PARENTS = [
  ['song', 'songs'],
  ['video', 'videos'],
  ['project_task', 'project_tasks'],
];

/** Запись по id; нет такой - null */
function findRecord(app, collection, id) {
  try {
    return app.findRecordById(collection, id);
  } catch (_error) {
    return null;
  }
}

/** Проект записи: свой или через песню и видео; у личной записи - null */
function findProject(app, record) {
  const own = record.getString('project');

  if (own) {
    return findRecord(app, 'projects', own);
  }

  for (const [field, collection] of PARENTS) {
    const parent =
      record.getString(field) &&
      findRecord(app, collection, record.getString(field));

    if (parent) {
      return findRecord(app, 'projects', parent.getString('project'));
    }
  }

  return null;
}

/** Текст, в котором упоминают: у заметки - text, у остального - название */
function getText(record) {
  return record.collection().name === 'notes'
    ? record.getString('text')
    : record.getString('title');
}

/** Логины, упомянутые в тексте */
function getUsernames(text) {
  const usernames = [];
  for (const match of text.matchAll(MENTION_RE)) {
    const isPartOfWord =
      match.index > 0 && WORD_BEFORE_MENTION_RE.test(text[match.index - 1]);

    if (!isPartOfWord && !usernames.includes(match[1])) {
      usernames.push(match[1]);
    }
  }

  return usernames;
}

/** Участники, которые видят запись: у заметки зависит от того, кому её показал автор */
function getViewers(project, record) {
  const members = require(`${__hooks}/lib/note-visibility.js`).getMembers(
    project
  );
  const visibility = record.getString('visibility');

  if (record.collection().name !== 'notes' || visibility === 'project') {
    return members;
  }

  if (visibility !== 'selected') {
    return [];
  }

  const recipients = Array.from(record.getStringSlice('recipients'));

  return members.filter((id) => recipients.includes(id));
}

/** Кто назначен и кто упомянут в записи и видит её */
function getPeople(app, project, record) {
  const usernames = getUsernames(getText(record));
  const assigned = Array.from(record.getStringSlice('assignees'));

  if (usernames.length === 0 && assigned.length === 0) {
    return { assign: [], mention: [] };
  }

  const viewers = getViewers(project, record);
  const mentioned = app
    .findRecordsByIds('users', viewers)
    .filter((user) => usernames.includes(user.getString('username')))
    .map((user) => user.id);

  return {
    assign: assigned.filter((id) => viewers.includes(id)),
    mention: mentioned,
  };
}

/** Устройства человека, на которых включены уведомления */
function findDevices(app, userId) {
  return app.findRecordsByFilter('push_devices', 'user = {:user}', '', 0, 0, {
    user: userId,
  });
}

/** Положить в очередь; без устройств извещать некуда. extra - подробности события календаря */
function addEvent(app, record, project, actorId, userId, kind, extra = {}) {
  if (userId === actorId || findDevices(app, userId).length === 0) {
    return;
  }

  const event = new Record(app.findCollectionByNameOrId('push_events'));
  event.load({
    user: userId,
    actor: actorId,
    project: project.id,
    kind,
    collection: record.collection().name,
    record: record.id,
    ...extra,
  });
  app.save(event);
}

/** Сохранить запись и поставить в очередь тех, кого назначили или упомянули этим сохранением */
function watch(event) {
  // приложение запоминается заранее: хук снаружи мог открыть транзакцию (other.pb.js)
  const { app, record } = event;
  const previous = record.isNew() ? null : record.original();
  const result = event.next();

  if (!event.auth || event.hasSuperuserAuth()) {
    return result;
  }

  // уведомление не должно мешать сохранению
  try {
    const project = findProject(app, record);

    if (!project) {
      return result;
    }

    const before = previous
      ? getPeople(app, project, previous)
      : { assign: [], mention: [] };
    const after = getPeople(app, project, record);
    const assigned = after.assign.filter((id) => !before.assign.includes(id));
    const mentioned = after.mention.filter(
      (id) => !before.mention.includes(id) && !assigned.includes(id)
    );
    for (const id of assigned) {
      addEvent(app, record, project, event.auth.id, id, 'assign');
    }

    for (const id of mentioned) {
      addEvent(app, record, project, event.auth.id, id, 'mention');
    }
  } catch (error) {
    app.logger().error('push: событие не записано', 'error', String(error));
  }

  return result;
}

/** Время события, мс */
function getTime(event) {
  return new Date(event.getString('created').replace(' ', 'T')).getTime();
}

/** По каким полям события собираются в одно уведомление */
function getGroupFields(kind) {
  const isCalendar = kind.startsWith('event_');

  return isCalendar
    ? ['user', 'actor', 'record', 'day']
    : ['user', 'actor', 'project'];
}

/**
 * Назначения одного человека одним автором в проекте - одна группа, правки одного события
 * календаря - тоже, упоминания - по одному
 */
function getGroups(events) {
  const groups = {};
  for (const event of events) {
    const kind = event.getString('kind');
    const key =
      kind === 'mention'
        ? event.id
        : getGroupFields(kind)
            .map((field) => event.getString(field))
            .join('|');
    groups[key] = [...(groups[key] || []), event];
  }

  return Object.values(groups);
}

/** Пора отправлять: упоминание - сразу, остальное - когда новых правок уже нет */
function checkIsDue(group) {
  if (group[0].getString('kind') === 'mention') {
    return true;
  }

  const now = Date.now();
  const times = group.map(getTime);

  return (
    now - Math.max(...times) >= QUIET_MS ||
    now - Math.min(...times) >= MAX_WAIT_MS
  );
}

/**
 * Забрать из очереди то, что пора отправить
 *
 * Запись удаляется до отправки и в транзакции: расписание и запрос приложения не отправят одно и
 * то же дважды
 */
function takeGroups(app, filter, params) {
  let taken = [];
  app.runInTransaction((transaction) => {
    const events = transaction.findRecordsByFilter(
      'push_events',
      filter,
      'created',
      0,
      0,
      params
    );
    taken = getGroups(events).filter(checkIsDue);
    for (const event of taken.flat()) {
      transaction.delete(event);
    }
  });

  return taken;
}

/** Начало текста: без разметки, логины - именами, переводы строк - пробелами */
function getExcerpt(app, text) {
  const usernames = getUsernames(text);
  const names = {};
  for (const username of usernames) {
    try {
      names[username] = app
        .findFirstRecordByData('users', 'username', username)
        .getString('name');
    } catch (_error) {
      // нет такого человека: остаётся как написано
    }
  }

  const plain = MARKUP_RES.reduce(
    (result, pattern) => result.replace(pattern, '$1'),
    text
  );
  const line = plain
    .replace(MENTION_RE, (mention, username) => names[username] || mention)
    .replace(/\s+/g, ' ')
    .trim();
  const chars = Array.from(line);

  return chars.length > TEXT_MAX
    ? `${chars.slice(0, TEXT_MAX).join('').trim()}…`
    : line;
}

/** "29 дек." */
function getDateLabel(date) {
  return `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
}

/** Срок в подписи: у дела и этапа "до 29 дек.", у публикации - сам день */
function getDueLabel(record) {
  const isPost = ['posts', 'video_posts'].includes(record.collection().name);
  // дата публикации, привязанной к релизу, считается от релиза и здесь не показывается
  const isFromRelease = record.getString('anchor') === 'release';
  const date = isPost
    ? record.getString('date')
    : record.getString('due') || record.getString('deadline');

  if (!date || isFromRelease) {
    return '';
  }

  const day = getDateLabel(date);

  return isPost ? `, ${day}` : `, до ${day}`;
}

/** К чему относится: песня, видео, карточка задачи, иначе проект */
function getSource(app, project, record) {
  for (const [field, collection] of PARENTS) {
    const parent =
      record.getString(field) &&
      findRecord(app, collection, record.getString(field));

    if (parent) {
      return parent.getString('title');
    }
  }

  return getProjectLabel(project);
}

/** Проект в тексте уведомления */
function getProjectLabel(project) {
  return `Проект "${project.getString('name')}"`;
}

/** Страница, где лежит заметка: этап, песня, видео, задача или раздел "Заметки" */
function getNotePath(note) {
  const [song, stage, video, videoStage, task, taskStage] = [
    'song',
    'stage',
    'video',
    'video_stage',
    'project_task',
    'other_stage',
  ].map((field) => note.getString(field));

  if (song) {
    return stage ? `songs/${song}/stages/${stage}` : `songs/${song}`;
  }

  if (video) {
    return videoStage
      ? `videos/${video}/stages/${videoStage}`
      : `videos/${video}`;
  }

  if (taskStage) {
    return `tasks/stages/${taskStage}`;
  }

  return task ? `tasks/${task}` : 'notes';
}

/** "5 новых дел", "2 новых дела", "21 новое дело" */
function getCountLabel(count) {
  const tens = count % 100;
  const ones = count % 10;

  if (ones === 1 && tens !== 11) {
    return `${count} новое дело`;
  }

  const isFew = ones >= 2 && ones <= 4 && (tens < 12 || tens > 14);

  return isFew ? `${count} новых дела` : `${count} новых дел`;
}

/** Уведомление об упоминании; заметку, которую видят не все, на экран не выводим */
function getMentionMessage(app, project, record, author) {
  const isNote = record.collection().name === 'notes';
  const isRestricted = isNote && record.getString('visibility') !== 'project';
  const path = isNote
    ? `${getNotePath(record)}#note-${record.id}`
    : `plan#${record.id}`;

  return {
    title: `${author}: упоминание в ${isNote ? 'заметке' : 'деле'}`,
    body: isRestricted
      ? getProjectLabel(project)
      : [
          getExcerpt(app, getText(record)),
          getSource(app, project, record),
        ].join('\n'),
    url: `/p/${project.id}/${path}`,
  };
}

/** Уведомление о назначении: одно дело - с названием, несколько - числом */
function getAssignMessage(app, project, records, author) {
  if (records.length > 1) {
    return {
      title: `${author}: ${getCountLabel(records.length)} для вас`,
      body: getProjectLabel(project),
      url: `/p/${project.id}/plan`,
    };
  }

  const [record] = records;

  return {
    title: `${author}: новое дело для вас`,
    body: [
      getExcerpt(app, getText(record)) + getDueLabel(record),
      getSource(app, project, record),
    ].join('\n'),
    url: `/p/${project.id}/plan#${record.id}`,
  };
}

/** Дело ещё не сделано */
function checkIsOpen(record) {
  return (
    !record.getBool('done') &&
    !DONE_STATUSES.includes(record.getString('status'))
  );
}

/** Текст уведомления; то, что за это время отменили, удалили или закрыли, - null */
function getMessage(app, group) {
  const [first] = group;
  const kind = first.getString('kind');
  const userId = first.getString('user');
  const project = findRecord(app, 'projects', first.getString('project'));
  const actor = findRecord(app, 'users', first.getString('actor'));

  if (!project || !actor) {
    return null;
  }

  const author = actor.getString('name');

  if (kind.startsWith('event_')) {
    return require(`${__hooks}/lib/event-messages.js`).getQueuedMessage(
      app,
      group,
      project,
      author,
      userId
    );
  }

  const records = {};
  for (const event of group) {
    const record = findRecord(
      app,
      event.getString('collection'),
      event.getString('record')
    );
    const isActual =
      record &&
      getPeople(app, project, record)[kind].includes(userId) &&
      (kind === 'mention' || checkIsOpen(record));

    if (isActual) {
      records[record.id] = record;
    }
  }

  const actual = Object.values(records);

  if (actual.length === 0) {
    return null;
  }

  return kind === 'mention'
    ? getMentionMessage(app, project, actual[0], author)
    : getAssignMessage(app, project, actual, author);
}

/** Отправить группу; то, о чём сообщать уже незачем, пропускается */
function sendGroup(app, group) {
  const message = getMessage(app, group);

  if (message) {
    sendTo(app, group[0].getString('user'), message);
  }
}

/** Отправить на все устройства человека; ttl - сколько хранить для выключенного телефона, секунды */
function sendTo(app, userId, message, ttl) {
  const user = findRecord(app, 'users', userId);
  const { checkIsConfirmed } = require(`${__hooks}/lib/access.js`);

  if (!user || !checkIsConfirmed(user)) {
    return;
  }

  const webPush = require(`${__hooks}/lib/web-push.js`);
  const keys = getKeys(app);
  for (const device of findDevices(app, user.id)) {
    // не ответила одна служба - остальные устройства всё равно получат
    try {
      const status = webPush.send(
        device,
        keys,
        app.settings().meta.appURL,
        message,
        ttl
      );

      if (GONE_STATUSES.includes(status)) {
        app.delete(device);
      } else if (status >= 300) {
        app.logger().warn('push: служба отказала', 'status', status);
      }
    } catch (error) {
      app.logger().warn('push: не отправлено', 'error', String(error));
    }
  }
}

/** По расписанию: всё, что пора отправить */
function sendDue(app) {
  for (const group of takeGroups(app, 'id != ""', {})) {
    sendGroup(app, group);
  }
}

/** Сразу после сохранения заметки: упоминания, которые сделал этот человек */
function sendMentions(app, actorId) {
  const groups = takeGroups(app, 'kind = "mention" && actor = {:actor}', {
    actor: actorId,
  });
  for (const group of groups) {
    sendGroup(app, group);
  }
}

/** Ключи сервера; первых ещё нет - создать */
function getKeys(app) {
  let keys;
  app.runInTransaction((transaction) => {
    [keys] = transaction.findRecordsByFilter('push_keys', 'id != ""', '', 1, 0);

    if (keys) {
      return;
    }

    const pair = require(`${__hooks}/lib/web-push.js`).createKeys();
    keys = new Record(transaction.findCollectionByNameOrId('push_keys'));
    keys.set('public_key', pair.publicKey);
    keys.set('private_key', pair.privateKey);
    transaction.save(keys);
  });

  return keys;
}

/** Лишние устройства человека: остаются те, где приложение открывали последними */
function dropExtraDevices(app, userId) {
  const extra = app.findRecordsByFilter(
    'push_devices',
    'user = {:user}',
    '-created,-@rowid',
    0,
    DEVICES_MAX,
    { user: userId }
  );
  for (const device of extra) {
    app.delete(device);
  }
}

/**
 * Подключить устройство к вошедшему; раньше на нём мог быть другой человек
 *
 * Приложение вызывает это при каждом запуске. Запись создаётся заново, поэтому её дата - когда
 * устройством пользовались последний раз
 */
function saveDevice(event) {
  const { checkIsConfirmed } = require(`${__hooks}/lib/access.js`);

  if (!checkIsConfirmed(event.auth)) {
    throw new ForbiddenError('Нет доступа.');
  }

  const body = JSON.parse(JSON.stringify(event.requestInfo().body));
  const endpoint = String(body.endpoint || '');
  const keys = body.keys || {};
  const isValid =
    PUSH_HOST_RE.test(endpoint) &&
    DEVICE_KEY_RE.test(keys.p256dh) &&
    DEVICE_SECRET_RE.test(keys.auth);

  if (!isValid) {
    throw new BadRequestError('Этот браузер не подходит для уведомлений.');
  }

  event.app.runInTransaction((app) => {
    const [saved] = app.findRecordsByFilter(
      'push_devices',
      'endpoint = {:endpoint}',
      '',
      1,
      0,
      { endpoint }
    );

    if (saved) {
      app.delete(saved);
    }

    const device = new Record(app.findCollectionByNameOrId('push_devices'));
    device.load({
      user: event.auth.id,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
    });
    app.save(device);
    dropExtraDevices(app, event.auth.id);
  });

  return { ok: true };
}

/** Люди проекта, до которых уведомления не дойдут: не включены ни на одном устройстве */
function getUnreachable(app, project) {
  const { checkIsConfirmed } = require(`${__hooks}/lib/access.js`);
  const { getMembers } = require(`${__hooks}/lib/note-visibility.js`);

  return app
    .findRecordsByIds('users', getMembers(project))
    .filter(
      (user) =>
        !checkIsConfirmed(user) || findDevices(app, user.id).length === 0
    )
    .map((user) => user.id);
}

/** Забыть устройства человека */
function forgetDevices(app, userId) {
  for (const device of findDevices(app, userId)) {
    app.delete(device);
  }
}

module.exports = {
  findRecord,
  getExcerpt,
  getDateLabel,
  addEvent,
  watch,
  sendTo,
  getUnreachable,
  sendDue,
  sendMentions,
  getKeys,
  saveDevice,
  forgetDevices,
};
