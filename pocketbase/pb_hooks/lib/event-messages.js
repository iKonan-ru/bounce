// Тексты уведомлений о событиях календаря и очередь сообщений о новом событии, переносе и отмене.
//
// Время в тексте - по часам события. Телефон в другом поясе подставляет вместо {when} своё
// (public/push-sw.js): для этого в уведомлении есть моменты начала и конца.

/** Дни недели с понедельника */
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const WEEKDAY_LABELS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

/** Поля, по которым видно, что событие перенесли */
const SCHEDULE_FIELDS = [
  'day',
  'end_day',
  'start_time',
  'end_time',
  'timezone',
  'repeat',
  'repeat_days',
  'repeat_until',
];

const HOUR = 60;
const DAY = 24 * HOUR;
const MINUTE_MS = 60 * 1000;

/** На сколько минут может разойтись точное напоминание с расписанием */
const DRIFT_MAX = 2;

/** "1 минуту", "2 минуты", "5 минут" */
function getCount(count, [one, few, many]) {
  const tens = count % 100;
  const ones = count % 10;

  if (ones === 1 && tens !== 11) {
    return `${count} ${one}`;
  }

  const isFew = ones >= 2 && ones <= 4 && (tens < 12 || tens > 14);

  return `${count} ${isFew ? few : many}`;
}

/** Через сколько дней: "сегодня", "завтра", "через неделю", "через 3 дня" */
function getDaysLead(count) {
  if (count <= 1) {
    return count === 1 ? 'завтра' : 'сегодня';
  }

  if (count === 7) {
    return 'через неделю';
  }

  return count % 7 === 0
    ? `через ${getCount(count / 7, ['неделю', 'недели', 'недель'])}`
    : `через ${getCount(count, ['день', 'дня', 'дней'])}`;
}

/** Через сколько минут начало */
function getMinutesLead(minutes) {
  if (minutes <= 0) {
    return 'сейчас';
  }

  if (minutes % DAY === 0 || minutes > 2 * DAY) {
    return getDaysLead(Math.round(minutes / DAY));
  }

  const hours = Math.floor(minutes / HOUR);
  const rest = minutes % HOUR;

  if (hours === 0) {
    return `через ${getCount(rest, ['минуту', 'минуты', 'минут'])}`;
  }

  if (rest > 0) {
    return `через ${hours} ч ${rest} мин`;
  }

  return hours === 1
    ? 'через час'
    : `через ${getCount(hours, ['час', 'часа', 'часов'])}`;
}

/** "Вт, 29 дек." или "вт, 29 дек." */
function getDayLabel(day, isCapital) {
  const { getNumber } = require(`${__hooks}/lib/recurrence.js`);
  const { getDateLabel } = require(`${__hooks}/lib/push.js`);
  // 1970-01-01 - четверг
  const label = WEEKDAY_LABELS[(getNumber(day) + 3) % 7];
  const weekday = isCapital
    ? label.charAt(0).toUpperCase() + label.slice(1)
    : label;

  return `${weekday}, ${getDateLabel(day)}`;
}

/** Повтор словами; без повтора - пусто */
function getRepeatLabel(record) {
  const { getDateLabel } = require(`${__hooks}/lib/push.js`);
  const days = Array.from(record.getStringSlice('repeat_days'));
  const labels = WEEKDAY_LABELS.filter((_label, index) =>
    days.includes(WEEKDAYS[index])
  ).join(', ');
  const day = record.getString('day').slice(0, 10);
  const until = record.getString('repeat_until').slice(0, 10);
  const label = {
    day: 'Каждый день',
    week: `Каждую неделю: ${labels}`,
    two_weeks: `Раз в 2 недели: ${labels}`,
    month: `Каждый месяц, ${Number(day.slice(8))}-го`,
    year: 'Каждый год',
  }[record.getString('repeat')];

  if (!label) {
    return '';
  }

  return until ? `${label}, до ${getDateLabel(until)}` : label;
}

/** Последний день события, которое начинается в этот день */
function getLastDay(record, day) {
  const { getNumber, addDays } = require(`${__hooks}/lib/recurrence.js`);
  const endDay = record.getString('end_day').slice(0, 10);
  const first = record.getString('day').slice(0, 10);

  return endDay ? addDays(day, getNumber(endDay) - getNumber(first)) : day;
}

/** Когда: день и время по часам события; "весь день" и так понятно по дням */
function getWhenLabel(record, day) {
  const start = record.getString('start_time');
  const last = getLastDay(record, day);

  if (start) {
    return `${getDayLabel(day, true)}, ${start} - ${record.getString('end_time')}`;
  }

  return last > day
    ? `${getDayLabel(day, true)} - ${getDayLabel(last, false)}`
    : `${getDayLabel(day, true)}, весь день`;
}

/** Текст уведомления; строки вокруг времени пустыми не бывают */
function createMessage(record, day, title, { before = '', after = '', url }) {
  const lines = (when) => [before, when, after].filter(Boolean).join('\n');
  const message = { title, body: lines(getWhenLabel(record, day)), url };

  if (!record.getString('start_time')) {
    return message;
  }

  const { getStart } = require(`${__hooks}/lib/reminders.js`);
  const start = getStart(record, day);
  const [startMinutes, endMinutes] = ['start_time', 'end_time'].map((field) => {
    const [hours, minutes] = record.getString(field).split(':').map(Number);

    return hours * HOUR + minutes;
  });

  return {
    ...message,
    local: {
      timezone: record.getString('timezone'),
      body: lines('{when}'),
      start,
      end: start + ((endMinutes - startMinutes + DAY) % DAY) * MINUTE_MS,
    },
  };
}

/** Событие в календаре: месяц показывает его день, а список начинается с сегодняшнего */
function getUrl(record, day) {
  return `/p/${record.getString('project')}/calendar?view=month&day=${day}&event=${record.id}`;
}

/** Название события в уведомлении */
function getTitle(app, record) {
  return require(`${__hooks}/lib/push.js`).getExcerpt(
    app,
    record.getString('title')
  );
}

/** Напоминание: "Репетиция - через час" */
function getReminderMessage(app, _project, record, day, minutes, now) {
  const { getStart, getLocal } = require(`${__hooks}/lib/reminders.js`);
  const { getNumber } = require(`${__hooks}/lib/recurrence.js`);
  const title = getTitle(app, record);
  let lead = '';

  if (record.getString('start_time')) {
    const left = Math.round((getStart(record, day) - now) / MINUTE_MS);
    // сервер простаивал: пишем, сколько осталось на самом деле
    lead = getMinutesLead(
      Math.abs(left - minutes) <= DRIFT_MAX ? minutes : left
    );
  } else {
    const today = getLocal(now, record.getString('timezone')).slice(0, 10);
    lead = getDaysLead(getNumber(day) - getNumber(today));
  }

  return {
    ...createMessage(record, day, `${title} - ${lead}`, {
      after: require(`${__hooks}/lib/push.js`).getExcerpt(
        app,
        record.getString('text')
      ),
      url: getUrl(record, day),
    }),
    // уведомление пришло на выключенный телефон позже: без "через час"
    lateTitle: title,
  };
}

/** Ближайший день, в который событие ещё не началось; больше нет - пусто */
function getUpcomingDay(record, now) {
  const { getStart, getLocal } = require(`${__hooks}/lib/reminders.js`);
  const { addDays, getNextDay } = require(`${__hooks}/lib/recurrence.js`);
  const series = require(`${__hooks}/lib/events.js`).getSeries(record);
  const today = getLocal(now, record.getString('timezone')).slice(0, 10);
  const day = getNextDay(series, today);
  const hasStarted =
    day && record.getString('start_time') && getStart(record, day) <= now;

  return hasStarted ? getNextDay(series, addDays(day, 1)) : day;
}

/** Расписание события одной строкой: сравнить, перенесли ли его */
function getSchedule(record) {
  return SCHEDULE_FIELDS.map((field) => {
    const isDate = ['day', 'end_day', 'repeat_until'].includes(field);
    const value = record.getString(field);

    return field === 'repeat_days'
      ? Array.from(record.getStringSlice(field)).join()
      : value.slice(0, isDate ? 10 : undefined);
  }).join('|');
}

/** Сообщение о событии от имени человека */
function getChangeMessage(app, record, author, change) {
  const day = getUpcomingDay(record, Date.now());

  return (
    day &&
    createMessage(record, day, `${author}: ${change}`, {
      before: getTitle(app, record),
      after: getRepeatLabel(record),
      url: getUrl(record, day),
    })
  );
}

/**
 * Поставить в очередь сообщения о событии
 *
 * before и after - событие до и после (null - не было или удалено). Новым участникам - "новое
 * событие", прежним - перенос или отмена. О правке названия и подробностей и об уже прошедшем не
 * сообщаем. day - отменённый день серии: каждая отмена приходит отдельно
 */
function announce(event, before, after, day = '') {
  if (!event.auth || event.hasSuperuserAuth()) {
    return;
  }

  // сообщение не должно мешать сохранению
  try {
    const { app } = event;
    const { getPeople } = require(`${__hooks}/lib/events.js`);
    const { addEvent } = require(`${__hooks}/lib/push.js`);
    const now = Date.now();
    const record = after || before;
    const project = app.findRecordById('projects', record.getString('project'));
    const previous = before ? getPeople(project, before) : [];
    const add = (userId, kind, details) =>
      addEvent(app, record, project, event.auth.id, userId, kind, {
        day,
        details,
      });

    if (!getUpcomingDay(record, now)) {
      return;
    }

    if (!after) {
      // записи скоро не будет: текст готовится сразу
      const message = getChangeMessage(
        app,
        before,
        event.auth.getString('name'),
        'событие отменено'
      );
      // самого события скоро не будет
      message.url = message.url.split('&event=')[0];
      for (const id of previous) {
        add(id, 'event_cancelled', { message });
      }

      return;
    }

    const was = before ? getSchedule(before) : '';
    const isMoved = was !== getSchedule(after);
    for (const id of getPeople(project, after)) {
      if (!previous.includes(id)) {
        add(id, 'event_new', {});
      } else if (isMoved) {
        add(id, 'event_moved', { was });
      }
    }
  } catch (error) {
    event.app
      .logger()
      .error('календарь: сообщение не записано', 'error', String(error));
  }
}

/** Подробности сообщения из очереди */
function getDetails(queued) {
  return JSON.parse(queued.getString('details') || '{}') || {};
}

/**
 * Что сообщить по всем правкам одного события подряд; сообщать уже не о чем - null
 *
 * Создали и сразу удалили - ничего, создали и перенесли - "новое событие", вернули на прежнее
 * время - ничего
 */
function getQueuedMessage(app, group, project, author, userId) {
  const kinds = group.map((queued) => queued.getString('kind'));
  const cancelled = group.find(
    (queued) => queued.getString('kind') === 'event_cancelled'
  );
  const isNew = kinds.includes('event_new');

  if (cancelled) {
    const { message } = getDetails(cancelled);

    return isNew || !message ? null : message;
  }

  const { findRecord } = require(`${__hooks}/lib/push.js`);
  const { getPeople } = require(`${__hooks}/lib/events.js`);
  const record = findRecord(app, 'events', group[0].getString('record'));

  if (
    !record ||
    !project.getBool('calendar_enabled') ||
    !getPeople(project, record).includes(userId)
  ) {
    return null;
  }

  if (isNew) {
    return getChangeMessage(app, record, author, 'новое событие') || null;
  }

  return getDetails(group[0]).was === getSchedule(record)
    ? null
    : getChangeMessage(app, record, author, 'событие перенесено') || null;
}

module.exports = { getReminderMessage, announce, getQueuedMessage };
