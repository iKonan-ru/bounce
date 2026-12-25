/// <reference path="../pb_data/types.d.ts" />

// Push-уведомления (pb_hooks/push.pb.js). Все три коллекции закрыты для запросов: их ведёт сервер.
//
// push_keys - ключи сервера, одна запись; создаются, когда уведомления включают впервые.
// push_devices - устройства, на которых человек включил уведомления.
// push_events - кого и о чём известить; запись удаляется перед отправкой.

/** Обязательная связь: запись удаляется вместе с тем, на кого указывает */
function getOwnerField(name, collection) {
  return {
    name,
    type: 'relation',
    collectionId: collection.id,
    maxSelect: 1,
    required: true,
    cascadeDelete: true,
  };
}

/** Дата создания */
const CREATED = {
  name: 'created',
  type: 'autodate',
  onCreate: true,
  onUpdate: false,
};

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    const projects = app.findCollectionByNameOrId('projects');
    app.save(
      new Collection({
        type: 'base',
        name: 'push_keys',
        fields: [
          { name: 'public_key', type: 'text', required: true },
          { name: 'private_key', type: 'text', required: true, hidden: true },
        ],
      })
    );
    app.save(
      new Collection({
        type: 'base',
        name: 'push_devices',
        fields: [
          getOwnerField('user', users),
          { name: 'endpoint', type: 'text', required: true, max: 1000 },
          { name: 'p256dh', type: 'text', required: true, max: 100 },
          { name: 'auth', type: 'text', required: true, max: 50 },
          CREATED,
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_push_devices_endpoint ON push_devices (endpoint)',
          'CREATE INDEX idx_push_devices_user ON push_devices (user)',
        ],
      })
    );
    app.save(
      new Collection({
        type: 'base',
        name: 'push_events',
        fields: [
          getOwnerField('user', users),
          getOwnerField('actor', users),
          getOwnerField('project', projects),
          {
            name: 'kind',
            type: 'select',
            required: true,
            maxSelect: 1,
            values: ['assign', 'mention'],
          },
          { name: 'collection', type: 'text', required: true },
          { name: 'record', type: 'text', required: true },
          CREATED,
        ],
      })
    );
  },
  (app) => {
    for (const name of ['push_events', 'push_devices', 'push_keys']) {
      app.delete(app.findCollectionByNameOrId(name));
    }
  }
);
