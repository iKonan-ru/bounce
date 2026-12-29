// События календаря проекта (pb_hooks/events.pb.js).

/** Поля, которые человек меняет у повторяющегося события */
const EDITABLE_FIELDS = [
  'title',
  'text',
  'day',
  'end_day',
  'start_time',
  'end_time',
  'timezone',
  'repeat',
  'repeat_days',
  'repeat_until',
  'everyone',
  'participants',
  'reminders',
];

/** Самое длинное событие, дней */
const LENGTH_MAX = 366;

/** День из поля даты: без времени */
function getDay(record, field) {
  return record.getString(field).slice(0, 10);
}

/** Повтор события для расчёта дней (lib/recurrence.js) */
function getSeries(record) {
  return {
    day: getDay(record, 'day'),
    repeat: record.getString('repeat'),
    days: Array.from(record.getStringSlice('repeat_days')),
    until: getDay(record, 'repeat_until'),
    skipped: JSON.parse(record.getString('skipped') || '[]') || [],
  };
}

/** Проект события; календарь в нём выключен - отказ */
function getProject(app, record) {
  const project = app.findRecordById('projects', record.getString('project'));

  if (!project.getBool('calendar_enabled')) {
    throw new BadRequestError('Календарь выключен в настройках проекта.');
  }

  return project;
}

/** Кто участвует: выбранные люди или все; ушедшие из проекта не в счёт */
function getPeople(project, record) {
  const members = require(`${__hooks}/lib/note-visibility.js`).getMembers(
    project
  );
  const ids = Array.from(record.getStringSlice('participants'));

  return record.getBool('everyone')
    ? members
    : members.filter((id) => ids.includes(id));
}

/** Время начала и конца либо весь день, один или несколько */
function validateTime(record) {
  const { FIRST_DAY, LAST_DAY, getNumber } = require(
    `${__hooks}/lib/recurrence.js`
  );
  const day = getDay(record, 'day');
  const endDay = getDay(record, 'end_day');
  const start = record.getString('start_time');
  const end = record.getString('end_time');
  const zone = record.getString('timezone');

  if (day < FIRST_DAY || day > LAST_DAY) {
    throw new BadRequestError('Выберите дату события.');
  }

  if (Boolean(start) !== Boolean(end) || (start && start === end)) {
    throw new BadRequestError('Укажите время начала и конца.');
  }

  if (!zone || new Timezone(zone).string() !== zone) {
    throw new BadRequestError(
      'Не удалось определить часовой пояс. Обновите страницу.'
    );
  }

  const hasEndDay = !start && endDay && endDay !== day;

  if (hasEndDay && endDay < day) {
    throw new BadRequestError('Событие не может закончиться раньше начала.');
  }

  if (hasEndDay && getNumber(endDay) - getNumber(day) >= LENGTH_MAX) {
    throw new BadRequestError('Событие не может длиться больше года.');
  }

  record.set('day', day);
  record.set('end_day', hasEndDay ? endDay : '');
}

/** Повтор: лишние поля очищаются, первый день - тот, в который событие действительно есть */
function validateRepeat(record) {
  const { WEEK_STEPS, checkIsRepeat, getNextDay } = require(
    `${__hooks}/lib/recurrence.js`
  );
  const series = getSeries(record);

  if (!series.repeat) {
    record.set('repeat_days', []);
    record.set('repeat_until', '');
    record.set('skipped', []);

    return;
  }

  if (!checkIsRepeat(series.repeat)) {
    throw new BadRequestError('Выберите, как повторять событие.');
  }

  if (!WEEK_STEPS[series.repeat]) {
    record.set('repeat_days', []);
  } else if (series.days.length === 0) {
    throw new BadRequestError('Выберите дни недели.');
  }

  // пропуски сюда не входят: из-за них серия не сдвигается
  const first = getNextDay({ ...series, skipped: [] }, series.day);

  if (!first) {
    throw new BadRequestError(
      'До выбранной даты событие ни разу не повторится.'
    );
  }

  moveTo(record, first);
  record.set('repeat_until', series.until);
  record.set(
    'skipped',
    series.skipped.filter((day) => day > first)
  );
}

/** Участники - любые люди проекта; ушедшего можно оставить, но не добавить заново */
function validatePeople(project, record, previousIds) {
  if (record.getBool('everyone')) {
    record.set('participants', []);

    return;
  }

  const ids = Array.from(record.getStringSlice('participants'));
  const members = require(`${__hooks}/lib/note-visibility.js`).getMembers(
    project
  );

  if (ids.length === 0) {
    throw new BadRequestError('Выберите участников события.');
  }

  if (ids.some((id) => !members.includes(id) && !previousIds.includes(id))) {
    throw new BadRequestError('Участником может быть только человек проекта.');
  }
}

/** Проверить событие целиком; previousIds - кто был участником до правки */
function validate(app, record, previousIds) {
  const project = getProject(app, record);
  validateTime(record);
  validateRepeat(record);
  validatePeople(project, record, previousIds);
  require(`${__hooks}/lib/reminders.js`).validate(record);
}

/** Повторяющееся событие меняют и удаляют только с выбором, какие дни затронуть */
function requireSingle(record) {
  if (record.original().getString('repeat')) {
    throw new BadRequestError(
      'Событие повторяется: выберите, какие дни изменить.'
    );
  }
}

/** Начать событие с другого дня, сохранив, сколько дней оно длится */
function moveTo(record, day) {
  const { getNumber, addDays } = require(`${__hooks}/lib/recurrence.js`);
  const endDay = getDay(record, 'end_day');
  const length = getNumber(endDay) - getNumber(getDay(record, 'day'));
  record.set('day', day);
  record.set('end_day', endDay ? addDays(day, length) : '');
}

/** Новое событие с теми же проектом, автором и полями, что у серии, но с выбранного дня */
function createFrom(app, source, day) {
  const record = new Record(app.findCollectionByNameOrId('events'));
  for (const field of ['project', 'author', 'muted', ...EDITABLE_FIELDS]) {
    record.set(field, source.get(field));
  }
  moveTo(record, day);

  return record;
}

/** Записать правку человека, проверить и сохранить; id события */
function saveFields(app, record, fields, previousIds) {
  for (const field of EDITABLE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(fields, field)) {
      record.set(field, fields[field]);
    }
  }
  validate(app, record, previousIds);
  app.save(record);

  return record.id;
}

/** Только один день: серия его пропускает, правка становится отдельным событием */
function changeOne(app, record, day, fields) {
  const { getNextDay } = require(`${__hooks}/lib/recurrence.js`);
  const series = getSeries(record);
  const people = Array.from(record.getStringSlice('participants'));
  let id = '';

  if (fields) {
    const single = createFrom(app, record, day);
    id = saveFields(app, single, { ...fields, repeat: '' }, people);
  }

  series.skipped = [...series.skipped, day];

  if (getNextDay(series, series.day)) {
    record.set('skipped', series.skipped);
    app.save(record);
  } else {
    app.delete(record);
  }

  return id;
}

/** Этот день и все следующие: серия заканчивается накануне, правка - новая серия */
function changeNext(app, record, day, fields) {
  const { addDays, getNextDay } = require(`${__hooks}/lib/recurrence.js`);
  const series = getSeries(record);
  const people = Array.from(record.getStringSlice('participants'));
  const isWhole = getNextDay(series, series.day) === day;

  if (isWhole) {
    if (fields) {
      moveTo(record, day);

      return saveFields(app, record, fields, people);
    }

    app.delete(record);

    return '';
  }

  let id = '';

  if (fields) {
    const next = createFrom(app, record, day);
    next.set('skipped', series.skipped);
    id = saveFields(app, next, fields, people);
  }

  record.set('repeat_until', addDays(day, -1));
  record.set(
    'skipped',
    series.skipped.filter((skipped) => skipped < day)
  );
  app.save(record);

  return id;
}

/**
 * Изменить или удалить повторяющееся событие
 *
 * Тело: day - день, на котором человек открыл событие; scope - "one" (только он) или "next" (он и все
 * следующие); event - новые поля события, null - удалить. Ответ: id события с правкой
 */
function change(event) {
  const body = JSON.parse(JSON.stringify(event.requestInfo().body));
  const day = String(body.day || '');
  const changes = { one: changeOne, next: changeNext };
  const fields = body.event || null;

  if (!Object.prototype.hasOwnProperty.call(changes, body.scope)) {
    throw new BadRequestError('Выберите, какие дни изменить.');
  }

  let id = '';
  let before = null;
  event.app.runInTransaction((app) => {
    const record = app.findRecordById('events', event.request.pathValue('id'));
    const projectId = record.getString('project');
    const canWork =
      require(`${__hooks}/lib/access.js`).checkIsConfirmed(event.auth) &&
      require(`${__hooks}/lib/planner.js`)
        .getProjectWorkers(app, projectId)
        .includes(event.auth.id);

    if (!canWork) {
      throw new ForbiddenError('События меняют исполнители и редакторы.');
    }

    getProject(app, record);
    const { getDays } = require(`${__hooks}/lib/recurrence.js`);
    const isDay = /^\d{4}-\d{2}-\d{2}$/.test(day);
    const series = getSeries(record);

    if (!isDay || !series.repeat || getDays(series, day, day).length === 0) {
      throw new BadRequestError(
        'Этого события уже нет: его изменили или удалили.'
      );
    }

    before = createFrom(app, record, day);

    if (body.scope === 'one') {
      before.set('repeat', '');
      before.set('repeat_days', []);
      before.set('repeat_until', '');
    } else {
      before.set('skipped', series.skipped);
    }

    before.set('id', record.id);
    id = changes[body.scope](app, record, day, fields);
  });

  const { findRecord } = require(`${__hooks}/lib/push.js`);
  const isGone = !findRecord(event.app, 'events', before.id);
  require(`${__hooks}/lib/event-messages.js`).announce(
    event,
    before,
    id ? event.app.findRecordById('events', id) : null,
    id || isGone ? '' : day
  );

  return { id };
}

/** Напоминать ли вошедшему об этом событии: решает каждый участник, даже с доступом на просмотр */
function mute(event) {
  const { checkIsConfirmed } = require(`${__hooks}/lib/access.js`);
  const body = JSON.parse(JSON.stringify(event.requestInfo().body));
  event.app.runInTransaction((app) => {
    const record = app.findRecordById('events', event.request.pathValue('id'));
    const project = getProject(app, record);

    if (
      !checkIsConfirmed(event.auth) ||
      !getPeople(project, record).includes(event.auth.id)
    ) {
      throw new ForbiddenError('Вы не участвуете в этом событии.');
    }

    record.set(body.muted === true ? 'muted+' : 'muted-', event.auth.id);
    app.save(record);
  });

  return { ok: true };
}

/** Кому в проекте уведомления не придут; видят те, кто ведёт события */
function getUnreachable(event) {
  const { app } = event;
  const project = app.findRecordById('projects', event.request.pathValue('id'));
  const canWork =
    require(`${__hooks}/lib/access.js`).checkIsConfirmed(event.auth) &&
    require(`${__hooks}/lib/planner.js`)
      .getProjectWorkers(app, project.id)
      .includes(event.auth.id);

  if (!canWork) {
    throw new ForbiddenError('События ведут исполнители и редакторы.');
  }

  return {
    users: require(`${__hooks}/lib/push.js`).getUnreachable(app, project),
  };
}

module.exports = {
  validate,
  getProject,
  getSeries,
  getPeople,
  requireSingle,
  change,
  mute,
  getUnreachable,
};
