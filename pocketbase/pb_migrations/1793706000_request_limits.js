/// <reference path="../pb_data/types.d.ts" />

// Ограничения запросов: сервер небольшой, и один человек не должен занимать его целиком.
//
// Пакетный запрос - до 512 КБ: приложение шлёт в нём только текст. Подключений за изменениями -
// до 30 в минуту с адреса. Песня и промо-план создаются по шаблону одним пакетом, и общий предел
// "20 созданий за 5 секунд" отклонял длинный шаблон: у этапов песни и публикаций он свой.
// В журнале - только отказы и ошибки, за два дня.

/** Предел пакетного запроса, байты */
const BATCH_MAX_BYTES = 512 * 1024;

/** Сколько дней хранится журнал и сколько хранился раньше */
const LOG_DAYS = 2;
const PREVIOUS_LOG_DAYS = 5;

/** Уровень журнала: предупреждения и ошибки */
const LOG_LEVEL_WARN = 4;

/** Свои пределы частоты */
const LIMITS = [
  { label: 'GET /api/realtime', audience: '', duration: 60, maxRequests: 30 },
  { label: 'song_stages:create', audience: '', duration: 5, maxRequests: 200 },
  { label: 'posts:create', audience: '', duration: 5, maxRequests: 200 },
];

/** Правила ограничения частоты без своих */
function getOtherLimits(settings) {
  const rules = [];
  for (const rule of settings.rateLimits.rules) {
    if (!LIMITS.some((limit) => limit.label === rule.label)) {
      rules.push(rule);
    }
  }

  return rules;
}

migrate(
  (app) => {
    const settings = app.settings();
    settings.batch.maxBodySize = BATCH_MAX_BYTES;
    settings.logs.maxDays = LOG_DAYS;
    settings.logs.minLevel = LOG_LEVEL_WARN;
    settings.rateLimits.rules = [...LIMITS, ...getOtherLimits(settings)];
    app.save(settings);
  },
  (app) => {
    const settings = app.settings();
    settings.batch.maxBodySize = 0;
    settings.logs.maxDays = PREVIOUS_LOG_DAYS;
    settings.logs.minLevel = 0;
    settings.rateLimits.rules = getOtherLimits(settings);
    app.save(settings);
  }
);
