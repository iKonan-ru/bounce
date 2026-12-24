/// <reference path="../pb_data/types.d.ts" />

// Одноразовые ссылки: приглашение в проект и новый пароль (pb_hooks/access-links.pb.js). В базе -
// только хеш ключа из ссылки. Создают и гасят ссылки хуки; владелец проекта видит свои
// действующие приглашения и может их отозвать.

/** Метка ограничения частоты: префикс адресов, доступных без входа */
const LIMIT_LABEL = '/api/bounce/access-links/';

/** Владелец проекта с действующим доступом */
const OWNER =
  '@request.auth.id != "" && (@request.auth.totp_enabled = true || (@request.auth.is_admin = false && @request.auth.can_create_projects = false)) && project.owner = @request.auth.id';

/** Правила ограничения частоты без правила для ссылок */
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
    const users = app.findCollectionByNameOrId('users');
    const projects = app.findCollectionByNameOrId('projects');
    const links = new Collection({
      type: 'base',
      name: 'access_links',
      listRule: `${OWNER} && expires_at > @now`,
      viewRule: `${OWNER} && expires_at > @now`,
      createRule: null,
      updateRule: null,
      deleteRule: OWNER,
      fields: [
        {
          name: 'kind',
          type: 'select',
          required: true,
          maxSelect: 1,
          values: ['invite', 'password'],
        },
        {
          name: 'token_hash',
          type: 'text',
          required: true,
          max: 64,
          hidden: true,
        },
        { name: 'expires_at', type: 'date', required: true },
        {
          name: 'author',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
          cascadeDelete: true,
        },
        // приглашение: проект, имя, роль и право загружать файлы
        {
          name: 'project',
          type: 'relation',
          collectionId: projects.id,
          maxSelect: 1,
          cascadeDelete: true,
        },
        { name: 'name', type: 'text', max: 60 },
        {
          name: 'role',
          type: 'select',
          maxSelect: 1,
          values: ['editor', 'contributor', 'commenter', 'viewer'],
        },
        { name: 'can_upload', type: 'bool' },
        // новый пароль: чей
        {
          name: 'user',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          cascadeDelete: true,
        },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_access_links_token ON access_links (token_hash)',
        'CREATE INDEX idx_access_links_project ON access_links (project)',
      ],
    });
    app.save(links);

    const settings = app.settings();
    // в начало списка: общее правило "/api/" иначе сработало бы раньше
    settings.rateLimits.rules = [
      { label: LIMIT_LABEL, audience: '', duration: 60, maxRequests: 30 },
      ...getOtherLimits(settings),
    ];
    app.save(settings);
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('access_links'));
    const settings = app.settings();
    settings.rateLimits.rules = getOtherLimits(settings);
    app.save(settings);
  }
);
