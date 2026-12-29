// Напоминания о событиях календаря: когда напомнить и кому.
//
// Время ближайшего напоминания лежит в самом событии (next_remind_at) и пересчитывается при каждом
// его сохранении. Расписание раз в минуту берёт события, у которых оно подошло.
//
// Напоминание - минуты до начала; у события на весь день - до полуночи его первого дня, поэтому
// "накануне в 19:00" - это 300, а "в этот день в 9:00" - минус 540.

/** Напоминаний у одного события */
const REMINDERS_MAX = 5;

/** Самое раннее: за 60 недель */
const MINUTES_MAX = 60 * 7 * 24 * 60;

/** У события на весь день: до 23:59 его первого дня */
const MINUTES_MIN = -(24 * 60 - 1);

const DAY_MINUTES = 24 * 60;
const MINUTE_MS = 60 * 1000;

/** Сколько после начала ещё можно напомнить: расписание срабатывает раз в минуту, мс */
const GRACE_MS = 5 * MINUTE_MS;

/** Через сколько "через час" в заголовке уже неверно: телефон был выключен, мс */
const LATE_MS = 10 * MINUTE_MS;

/** Сколько служба хранит напоминание, секунды */
const TTL_MIN = 60;
const TTL_MAX = 24 * 60 * 60;

/** Напоминания события по порядку: сначала самое раннее */
function getReminders(record) {
  return JSON.parse(record.getString('reminders') || '[]') || [];
}

/** Проверить напоминания: без повторов и по порядку */
function validate(record) {
  const isTimed = Boolean(record.getString('start_time'));
  const reminders = getReminders(record);
  const isValid =
    Array.isArray(reminders) &&
    reminders.every(
      (minutes) =>
        Number.isInteger(minutes) &&
        minutes >= MINUTES_MIN &&
        minutes <= MINUTES_MAX
    );

  if (!isValid) {
    throw new BadRequestError('Проверьте напоминания события.');
  }

  // "в этот день в 9:00" бывает только у события на весь день
  const kept = reminders.filter(
    (minutes, index) =>
      reminders.indexOf(minutes) === index && (!isTimed || minutes >= 0)
  );

  if (kept.length > REMINDERS_MAX) {
    throw new BadRequestError(
      `У события может быть не больше ${REMINDERS_MAX} напоминаний.`
    );
  }

  record.set(
    'reminders',
    kept.sort((first, second) => second - first)
  );
}

/** Момент по часам пояса, мс */
function getMoment(day, time, timezone) {
  const moment = new DateTime(`${day} ${time}:00`, timezone).string();

  return new Date(moment.replace(' ', 'T')).getTime();
}

/** День и время в этот момент по часам пояса: "гггг-мм-дд чч:мм" */
function getLocal(moment, timezone) {
  return new DateTime(new Date(moment).toISOString().replace('T', ' '))
    .time()
    .in(new Timezone(timezone))
    .format('2006-01-02 15:04');
}

/** Начало события в этот день, мс; весь день - полночь */
function getStart(record, day) {
  return getMoment(
    day,
    record.getString('start_time') || '00:00',
    record.getString('timezone')
  );
}

/** Когда напомнить о событии этого дня, мс */
function getRemindMoment(record, day, minutes) {
  if (record.getString('start_time')) {
    return getStart(record, day) - minutes * MINUTE_MS;
  }

  // по часам, а не по длине суток: в день перевода часов "19:00" остаётся "19:00"
  const { addDays } = require(`${__hooks}/lib/recurrence.js`);
  const shift = Math.floor(-minutes / DAY_MINUTES);
  const rest = -minutes - shift * DAY_MINUTES;
  const time = [Math.floor(rest / 60), rest % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');

  return getMoment(addDays(day, shift), time, record.getString('timezone'));
}

/** После этого момента напоминать о событии дня поздно, мс */
function getExpiry(record, day) {
  if (record.getString('start_time')) {
    return getStart(record, day) + GRACE_MS;
  }

  const { addDays } = require(`${__hooks}/lib/recurrence.js`);

  return getMoment(addDays(day, 1), '00:00', record.getString('timezone'));
}

/** Напоминания одного вида после момента after: первое и все остальные до until */
function getMoments(record, minutes, after, until) {
  const { addDays, getNextDay } = require(`${__hooks}/lib/recurrence.js`);
  const series = require(`${__hooks}/lib/events.js`).getSeries(record);
  const moments = [];
  // запас в два дня: часы пояса и перевод времени сдвигают день
  const first = new Date(after + minutes * MINUTE_MS)
    .toISOString()
    .slice(0, 10);
  let day = getNextDay(series, addDays(first, -2));
  while (day) {
    const at = getRemindMoment(record, day, minutes);

    if (at > after) {
      moments.push({ day, minutes, at });
    }

    if (at > after && at >= until) {
      return moments;
    }

    day = getNextDay(series, addDays(day, 1));
  }

  return moments;
}

/** Ближайшее напоминание после момента: дата для PocketBase; больше нет - пусто */
function getNext(record, after) {
  const moments = getReminders(record).flatMap((minutes) =>
    getMoments(record, minutes, after, after)
  );

  return moments.length > 0
    ? new Date(Math.min(...moments.map((moment) => moment.at)))
        .toISOString()
        .replace('T', ' ')
    : '';
}

/** Записать в событие, когда напомнить в следующий раз */
function schedule(record) {
  record.set('next_remind_at', getNext(record, Date.now()));
}

/**
 * Напоминания, которым пора: по одному на день события
 *
 * После простоя сервера опоздавшие уходят, только пока событие не началось
 */
function getDue(record, now) {
  const from =
    new Date(record.getString('next_remind_at').replace(' ', 'T')).getTime() -
    1;
  const byDay = {};
  for (const minutes of getReminders(record)) {
    for (const moment of getMoments(record, minutes, from, now)) {
      const isDue = moment.at <= now && getExpiry(record, moment.day) > now;

      if (isDue) {
        const known = byDay[moment.day];
        byDay[moment.day] = known && known.minutes < minutes ? known : moment;
      }
    }
  }

  return Object.values(byDay);
}

/** Кому напомнить: участники, которые не выключили это себе */
function getPeople(app, project, record) {
  const muted = Array.from(record.getStringSlice('muted'));

  return require(`${__hooks}/lib/events.js`)
    .getPeople(project, record)
    .filter((id) => !muted.includes(id));
}

/** Напоминание для отправки: текст, срок хранения, поправка для опоздавшего телефона */
function getMessage(app, project, record, { day, minutes }, now) {
  const { getReminderMessage } = require(`${__hooks}/lib/event-messages.js`);
  const ttl = Math.floor((getExpiry(record, day) - now) / 1000);

  return {
    message: {
      ...getReminderMessage(app, project, record, day, minutes, now),
      lateAt: now + LATE_MS,
    },
    ttl: Math.min(TTL_MAX, Math.max(TTL_MIN, ttl)),
  };
}

/**
 * Забрать напоминания, которым пора
 *
 * Следующее время записывается до отправки и в той же транзакции: второй раз то же не уйдёт. Мимо
 * app.save, чтобы событие не перечитывали все открытые приложения
 */
function takeDue(app, now) {
  const taken = [];
  app.runInTransaction((transaction) => {
    const records = transaction.findRecordsByFilter(
      'events',
      'next_remind_at != "" && next_remind_at <= {:now}',
      'next_remind_at',
      0,
      0,
      { now: new Date(now).toISOString().replace('T', ' ') }
    );
    for (const record of records) {
      const project = transaction.findRecordById(
        'projects',
        record.getString('project')
      );

      if (project.getBool('calendar_enabled')) {
        for (const moment of getDue(record, now)) {
          taken.push({ project, record, moment });
        }
      }

      transaction
        .db()
        .newQuery(
          'UPDATE {{events}} SET [[next_remind_at]] = {:next} WHERE [[id]] = {:id}'
        )
        .bind({ next: getNext(record, now), id: record.id })
        .execute();
    }
  });

  return taken;
}

/** По расписанию: напомнить обо всём, чему пора */
function sendDue(app) {
  const now = Date.now();
  const { sendTo } = require(`${__hooks}/lib/push.js`);
  for (const { project, record, moment } of takeDue(app, now)) {
    // ошибка в одном событии не мешает остальным
    try {
      const { message, ttl } = getMessage(app, project, record, moment, now);
      for (const userId of getPeople(app, project, record)) {
        sendTo(app, userId, message, ttl);
      }
    } catch (error) {
      app
        .logger()
        .error('календарь: напоминание не отправлено', 'error', String(error));
    }
  }
}

module.exports = { validate, schedule, sendDue, getStart, getLocal };
