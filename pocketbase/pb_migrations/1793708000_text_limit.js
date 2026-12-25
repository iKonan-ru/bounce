/// <reference path="../pb_data/types.d.ts" />

// Большие тексты - не чаще 30 за 10 секунд с одного адреса: перед каждым Caddy спрашивает
// /api/bounce/text-check (deploy/bounce.caddy) и до ответа текст не принимает.

/** Точная метка важнее общего предела на /api/ */
const LABEL = 'GET /api/bounce/text-check';

/** Правила частоты без этого правила */
function getOtherRules(settings) {
  return settings.rateLimits.rules.filter((rule) => rule.label !== LABEL);
}

migrate(
  (app) => {
    const settings = app.settings();
    settings.rateLimits.rules = [
      { label: LABEL, audience: '', duration: 10, maxRequests: 30 },
      ...getOtherRules(settings),
    ];
    app.save(settings);
  },
  (app) => {
    const settings = app.settings();
    settings.rateLimits.rules = getOtherRules(settings);
    app.save(settings);
  }
);
