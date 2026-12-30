/// <reference path="../pb_data/types.d.ts" />

// Подключения ИИ (pb_hooks/ai.pb.js): по ключу или через вход (OAuth). Человек видит и отключает
// только свои; создаёт и обновляет их сервер. От самого ключа и одноразового кода в базе только
// хеш, токены OAuth подписаны своим секретом подключения.

/** Метка ограничения частоты: адреса входа, доступные без сессии */
const LIMIT_LABEL = '/api/bounce/ai/oauth/';

/** Своё подключение; начатое, но не завершённое входом (есть код) не показывается */
const OWN =
  '@request.auth.id != "" && (@request.auth.totp_enabled = true || (@request.auth.is_admin = false && @request.auth.can_create_projects = false)) && user = @request.auth.id && code_hash = ""';

/** Правила ограничения частоты без правила для входа ИИ */
function getOtherLimits(settings) {
  const rules = [];
  for (const rule of settings.rateLimits.rules) {
    if (rule.label !== LIMIT_LABEL) {
      rules.push(rule);
    }
  }

  return rules;
}

migrate(
  (app) => {
    app.save(
      new Collection({
        type: 'base',
        name: 'ai_connections',
        listRule: OWN,
        viewRule: OWN,
        createRule: null,
        updateRule: null,
        deleteRule: OWN,
        fields: [
          {
            name: 'user',
            type: 'relation',
            collectionId: app.findCollectionByNameOrId('users').id,
            maxSelect: 1,
            required: true,
            cascadeDelete: true,
          },
          { name: 'name', type: 'text', required: true, max: 60 },
          {
            name: 'kind',
            type: 'select',
            required: true,
            maxSelect: 1,
            values: ['key', 'oauth'],
          },
          { name: 'key_hash', type: 'text', max: 64, hidden: true },
          // вход: одноразовый код и то, с чем его должны предъявить
          { name: 'code_hash', type: 'text', max: 64, hidden: true },
          { name: 'code_request', type: 'json', maxSize: 5000, hidden: true },
          // токены: секрет подписи, номер токена продления и когда он сменился
          { name: 'secret', type: 'text', max: 64, hidden: true },
          { name: 'generation', type: 'number', onlyInt: true, hidden: true },
          { name: 'rotated_at', type: 'date', hidden: true },
          // у ключа срока нет
          { name: 'expires_at', type: 'date', hidden: true },
          { name: 'last_used_at', type: 'date' },
          {
            name: 'created',
            type: 'autodate',
            onCreate: true,
            onUpdate: false,
          },
        ],
        indexes: [
          'CREATE INDEX idx_ai_connections_user ON ai_connections (user)',
          'CREATE UNIQUE INDEX idx_ai_connections_key ON ai_connections (key_hash) WHERE key_hash != ""',
          'CREATE UNIQUE INDEX idx_ai_connections_code ON ai_connections (code_hash) WHERE code_hash != ""',
        ],
      })
    );

    const settings = app.settings();
    // в начало списка: общее правило "/api/" иначе сработало бы раньше
    settings.rateLimits.rules = [
      { label: LIMIT_LABEL, audience: '', duration: 60, maxRequests: 60 },
      ...getOtherLimits(settings),
    ];
    app.save(settings);
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('ai_connections'));
    const settings = app.settings();
    settings.rateLimits.rules = getOtherLimits(settings);
    app.save(settings);
  }
);
