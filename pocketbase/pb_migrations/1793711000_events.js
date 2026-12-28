/// <reference path="../pb_data/types.d.ts" />

// Календарь проекта: владелец включает его в настройках, события ведут те же, кто ведёт дела, видят
// все участники. Поля и повторы проверяет сервер (pb_hooks/events.pb.js).

/** Пользователь вошёл, и 2FA у него подключена или не обязательна */
const CONFIRMED =
  '@request.auth.id != "" && (@request.auth.totp_enabled = true || (@request.auth.is_admin = false && @request.auth.can_create_projects = false))';

/** Владелец, редактор или исполнитель проекта */
const WORKER =
  'project.owner = @request.auth.id || project.editors.id ?= @request.auth.id || project.contributors.id ?= @request.auth.id';

/** Любая роль в проекте */
const MEMBER = `${WORKER} || project.commenters.id ?= @request.auth.id || project.viewers.id ?= @request.auth.id`;

/** Время "чч:мм" */
const TIME_PATTERN = '^([01][0-9]|2[0-3]):[0-5][0-9]$';

/** Участников в событии: больше людей в проекте не бывает */
const PEOPLE_MAX = 201;

/** Пропущенные дни серии: больше тысячи дат */
const SKIPPED_MAX_BYTES = 20000;

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    const projects = app.findCollectionByNameOrId('projects');
    projects.fields.add(new Field({ name: 'calendar_enabled', type: 'bool' }));
    app.save(projects);

    const viewRule = `${CONFIRMED} && (${MEMBER})`;
    const workRule = `${CONFIRMED} && (${WORKER})`;
    app.save(
      new Collection({
        type: 'base',
        name: 'events',
        listRule: viewRule,
        viewRule,
        createRule: `${workRule} && @request.body.author = @request.auth.id`,
        updateRule: `${workRule} && @request.body.project:isset = false && @request.body.author:isset = false`,
        deleteRule: workRule,
        fields: [
          {
            name: 'project',
            type: 'relation',
            collectionId: projects.id,
            maxSelect: 1,
            required: true,
            cascadeDelete: true,
          },
          {
            name: 'author',
            type: 'relation',
            collectionId: users.id,
            maxSelect: 1,
            required: true,
          },
          { name: 'title', type: 'text', required: true, max: 300 },
          { name: 'text', type: 'text', max: 10000 },
          // первый день; end_day - последний, только у события на несколько дней целиком
          { name: 'day', type: 'date', required: true },
          { name: 'end_day', type: 'date' },
          // без времени - весь день; конец раньше начала - уже на следующий день
          { name: 'start_time', type: 'text', pattern: TIME_PATTERN },
          { name: 'end_time', type: 'text', pattern: TIME_PATTERN },
          { name: 'timezone', type: 'text', required: true, max: 100 },
          {
            name: 'repeat',
            type: 'select',
            maxSelect: 1,
            values: ['day', 'week', 'two_weeks', 'month', 'year'],
          },
          {
            name: 'repeat_days',
            type: 'select',
            maxSelect: 7,
            values: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
          },
          { name: 'repeat_until', type: 'date' },
          { name: 'skipped', type: 'json', maxSize: SKIPPED_MAX_BYTES },
          // все в проекте, в том числе те, кто вступит позже; иначе - выбранные люди
          { name: 'everyone', type: 'bool' },
          {
            name: 'participants',
            type: 'relation',
            collectionId: users.id,
            maxSelect: PEOPLE_MAX,
          },
          {
            name: 'created',
            type: 'autodate',
            onCreate: true,
            onUpdate: false,
          },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: ['CREATE INDEX idx_events_project ON events (project, day)'],
      })
    );
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('events'));
    const projects = app.findCollectionByNameOrId('projects');
    projects.fields.removeByName('calendar_enabled');
    app.save(projects);
  }
);
