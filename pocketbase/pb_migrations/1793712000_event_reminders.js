/// <reference path="../pb_data/types.d.ts" />

// Напоминания о событиях календаря и сообщения о новом событии, переносе и отмене
// (pb_hooks/lib/reminders.js, event-messages.js).

/** Поля события, которые ведёт только сервер */
const SERVER_FIELDS = ['muted', 'next_remind_at'];

/** Участников в событии: больше людей в проекте не бывает */
const PEOPLE_MAX = 201;

/** Виды сообщений в очереди: дела и события */
const TASK_KINDS = ['assign', 'mention'];
const EVENT_KINDS = ['event_new', 'event_moved', 'event_cancelled'];

/** К правилу: эти поля в запросе не принимаются */
const SERVER_FIELDS_RULE = SERVER_FIELDS.map(
  (name) => ` && @request.body.${name}:isset = false`
).join('');

migrate(
  (app) => {
    const events = app.findCollectionByNameOrId('events');
    // минуты до начала; у события на весь день - до полуночи его первого дня
    events.fields.add(
      new Field({ name: 'reminders', type: 'json', maxSize: 200 })
    );
    // кому об этом событии не напоминать: каждый решает за себя
    events.fields.add(
      new Field({
        name: 'muted',
        type: 'relation',
        collectionId: app.findCollectionByNameOrId('users').id,
        maxSelect: PEOPLE_MAX,
      })
    );
    events.fields.add(
      new Field({ name: 'next_remind_at', type: 'date', hidden: true })
    );
    events.createRule += SERVER_FIELDS_RULE;
    events.updateRule += SERVER_FIELDS_RULE;
    events.indexes = [
      ...events.indexes,
      'CREATE INDEX idx_events_remind ON events (next_remind_at)',
    ];
    app.save(events);

    const queue = app.findCollectionByNameOrId('push_events');
    queue.fields.getByName('kind').values = [...TASK_KINDS, ...EVENT_KINDS];
    // у события: отменённый день, прежнее время, готовый текст об отмене
    queue.fields.add(new Field({ name: 'day', type: 'text' }));
    queue.fields.add(
      new Field({ name: 'details', type: 'json', maxSize: 10000 })
    );
    app.save(queue);
  },
  (app) => {
    const queue = app.findCollectionByNameOrId('push_events');
    for (const record of app.findRecordsByFilter(
      'push_events',
      'kind ~ "event_"',
      '',
      0,
      0
    )) {
      app.delete(record);
    }
    queue.fields.getByName('kind').values = TASK_KINDS;
    queue.fields.removeByName('day');
    queue.fields.removeByName('details');
    app.save(queue);

    const events = app.findCollectionByNameOrId('events');
    events.createRule = events.createRule.replace(SERVER_FIELDS_RULE, '');
    events.updateRule = events.updateRule.replace(SERVER_FIELDS_RULE, '');
    events.indexes = Array.from(events.indexes).filter(
      (index) => !index.includes('idx_events_remind')
    );
    for (const name of ['reminders', ...SERVER_FIELDS]) {
      events.fields.removeByName(name);
    }
    app.save(events);
  }
);
