// Дни повторяющегося события. Только расчёт: дни - строки "гггг-мм-дд", без часов и поясов.
//
// Событие: day - первый день, repeat - повтор ('' - нет), days - дни недели (у недельных), until -
// последний возможный день ('' - без конца), skipped - пропущенные дни.

/** Дни недели по порядку */
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/** Недель между повторами */
const WEEK_STEPS = { week: 1, two_weeks: 2 };

/** Месяцев между повторами */
const MONTH_STEPS = { month: 1, year: 12 };

/** Миллисекунд в сутках */
const DAY_MS = 24 * 60 * 60 * 1000;

/** Дней в неделе */
const WEEK = 7;

/** Дни, в которых бывают события */
const FIRST_DAY = '2000-01-01';
const LAST_DAY = '2100-12-31';

/** За сколько дней вперёд искать за раз: в году повтор есть всегда */
const SEARCH_DAYS = 400;

/** Номер дня */
function getNumber(day) {
  return Math.round(new Date(`${day}T00:00:00Z`).getTime() / DAY_MS);
}

/** День по номеру */
function getDay(number) {
  return new Date(number * DAY_MS).toISOString().slice(0, 10);
}

/** День через столько дней */
function addDays(day, count) {
  return getDay(getNumber(day) + count);
}

/** Понедельник недели, номер дня; 1970-01-01 - четверг */
function getMonday(number) {
  return number - ((number + 3) % WEEK);
}

/** Дни недельного повтора с первого по последний номер */
function getWeekNumbers(event, first, last) {
  const step = WEEK_STEPS[event.repeat] * WEEK;
  const start = getMonday(getNumber(event.day));
  const passed = Math.max(0, Math.floor((first - start) / step));
  const numbers = [];
  for (let monday = start + passed * step; monday <= last; monday += step) {
    for (const [index, weekday] of WEEKDAYS.entries()) {
      if (event.days.includes(weekday)) {
        numbers.push(monday + index);
      }
    }
  }

  return numbers;
}

/** Дни месячного и годового повтора; в коротком месяце 31-е число - последний день */
function getMonthNumbers(event, first, last) {
  const step = MONTH_STEPS[event.repeat];
  const [year, month, date] = event.day.split('-').map(Number);
  const [firstYear, firstMonth] = getDay(first).split('-').map(Number);
  const months = (firstYear - year) * 12 + firstMonth - month;
  const numbers = [];
  for (let index = Math.max(0, Math.floor(months / step)); ; index += 1) {
    const target = month - 1 + index * step;
    const length = new Date(Date.UTC(year, target + 1, 0)).getUTCDate();
    const number = Date.UTC(year, target, Math.min(date, length)) / DAY_MS;

    if (number > last) {
      return numbers;
    }

    numbers.push(number);
  }
}

/** Дни, в которые событие начинается, с from по to включительно */
function getDays(event, from, to) {
  const start = getNumber(event.day);
  const first = Math.max(start, getNumber(from));
  const until = event.repeat ? event.until || LAST_DAY : event.day;
  const last = Math.min(getNumber(until), getNumber(to));

  if (first > last) {
    return [];
  }

  let numbers = [];

  if (!event.repeat) {
    numbers = [start];
  } else if (event.repeat === 'day') {
    numbers = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  } else if (WEEK_STEPS[event.repeat]) {
    numbers = getWeekNumbers(event, first, last);
  } else {
    numbers = getMonthNumbers(event, first, last);
  }

  return numbers
    .filter((number) => number >= first && number <= last)
    .map(getDay)
    .filter((day) => !event.skipped.includes(day));
}

/** Первый день события, начиная с from; больше нет - пусто */
function getNextDay(event, from) {
  const last = event.until || LAST_DAY;
  let start = from > event.day ? from : event.day;
  while (start <= last) {
    const [found] = getDays(event, start, addDays(start, SEARCH_DAYS));

    if (found) {
      return found;
    }

    start = addDays(start, SEARCH_DAYS + 1);
  }

  return '';
}

/** Известный вид повтора; с другим расчёт не закончится */
function checkIsRepeat(repeat) {
  return [
    'day',
    ...Object.keys(WEEK_STEPS),
    ...Object.keys(MONTH_STEPS),
  ].includes(repeat);
}

module.exports = {
  WEEK_STEPS,
  FIRST_DAY,
  LAST_DAY,
  getNumber,
  addDays,
  checkIsRepeat,
  getDays,
  getNextDay,
};
