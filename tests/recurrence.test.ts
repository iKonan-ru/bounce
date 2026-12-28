// Дни повторяющегося события: сервер (pocketbase/pb_hooks/lib/recurrence.js) и устройство
// (src/entities/event/utils/recurrence.ts) считают одинаково.
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { getSeriesDays, type Series } from '@/entities/event';

/** Модуль расчёта: в хуках PocketBase только CommonJS */
interface RecurrenceLib {
  getDays: (event: Series, from: string, to: string) => string[];
  getNextDay: (event: Series, from: string) => string;
}

const requireModule = createRequire(import.meta.url);

/** Расчёт сервера */
const server: RecurrenceLib = requireModule(
  '../pocketbase/pb_hooks/lib/recurrence.js'
);

/** Событие с повтором; остальное - по умолчанию */
function createSeries(
  day: string,
  repeat: Series['repeat'],
  extra: Partial<Series> = {}
): Series {
  return { day, repeat, days: [], until: '', skipped: [], ...extra };
}

describe.each([
  ['сервер', server.getDays],
  ['устройство', getSeriesDays],
])('дни повторяющегося события: %s', (_name, getDays) => {
  it('без повтора - только свой день, если он в промежутке', () => {
    const event = createSeries('2026-12-28', '');
    expect(getDays(event, '2026-12-01', '2026-12-31')).toEqual(['2026-12-28']);
    expect(getDays(event, '2026-12-29', '2026-12-31')).toEqual([]);
  });

  it('каждый день - с первого дня по последний включительно', () => {
    const event = createSeries('2026-12-30', 'day', { until: '2027-01-02' });
    expect(getDays(event, '2026-12-01', '2027-12-31')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
  });

  it('каждую неделю по выбранным дням, дни недели до первого дня не считаются', () => {
    const event = createSeries('2026-12-31', 'week', { days: ['tue', 'thu'] });
    expect(getDays(event, '2026-12-28', '2027-01-10')).toEqual([
      '2026-12-31',
      '2027-01-05',
      '2027-01-07',
    ]);
  });

  it('раз в две недели - от недели первого дня, с какого промежутка ни смотреть', () => {
    const event = createSeries('2026-12-28', 'two_weeks', { days: ['mon'] });
    const all = getDays(event, '2026-12-28', '2027-12-31');
    expect(all.slice(0, 3)).toEqual(['2026-12-28', '2027-01-11', '2027-01-25']);
    expect(getDays(event, '2027-01-12', '2027-01-25')).toEqual(['2027-01-25']);
    expect(getDays(event, '2027-06-01', '2027-06-30')).toEqual(
      all.filter((day) => day.startsWith('2027-06'))
    );
  });

  it('каждый месяц 31-го: в коротком месяце - последний день', () => {
    const event = createSeries('2026-12-31', 'month');
    expect(getDays(event, '2027-01-01', '2027-04-30')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
    ]);
  });

  it('каждый год 29 февраля: в обычном году - 28-го', () => {
    const event = createSeries('2028-02-29', 'year');
    expect(getDays(event, '2028-01-01', '2032-12-31')).toEqual([
      '2028-02-29',
      '2029-02-28',
      '2030-02-28',
      '2031-02-28',
      '2032-02-29',
    ]);
  });

  it('пропущенные дни не входят', () => {
    const event = createSeries('2026-12-28', 'week', {
      days: ['mon'],
      skipped: ['2026-12-28', '2027-01-04'],
    });
    expect(getDays(event, '2026-12-01', '2027-01-20')).toEqual([
      '2027-01-11',
      '2027-01-18',
    ]);
  });
});

describe('следующий день повторяющегося события', () => {
  it('ищется за пропущенными', () => {
    const event = createSeries('2026-12-28', 'week', {
      days: ['mon'],
      skipped: ['2026-12-28', '2027-01-04'],
    });
    expect(server.getNextDay(event, '2026-12-01')).toBe('2027-01-11');
    expect(
      server.getNextDay({ ...event, until: '2027-01-04' }, '2026-12-01')
    ).toBe('');
  });

  it('следующий день бесконечной серии находится и через много лет', () => {
    const event = createSeries('2026-01-14', 'year');
    expect(server.getNextDay(event, '2090-01-15')).toBe('2091-01-14');
  });
});
