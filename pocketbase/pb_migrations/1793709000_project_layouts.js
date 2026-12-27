/// <reference path="../pb_data/types.d.ts" />

// Как человек разложил свои проекты: порядок, закреплённые и группы. Одна запись на человека с тем
// же id, видит и меняет её только он сам.

/** Раскладка на сотни проектов - около 10 КБ */
const LAYOUT_MAX_BYTES = 50000;

/** Своя запись человека с действующим доступом */
const OWN =
  '@request.auth.id != "" && (@request.auth.totp_enabled = true || (@request.auth.is_admin = false && @request.auth.can_create_projects = false)) && id = @request.auth.id && user = @request.auth.id';

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    const layouts = new Collection({
      type: 'base',
      name: 'project_layouts',
      listRule: OWN,
      viewRule: OWN,
      createRule: OWN,
      updateRule: `${OWN} && @request.body.user:changed = false`,
      deleteRule: null,
      fields: [
        {
          name: 'user',
          type: 'relation',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
          cascadeDelete: true,
        },
        { name: 'layout', type: 'json', maxSize: LAYOUT_MAX_BYTES },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
    });
    app.save(layouts);
  },
  (app) => {
    app.delete(app.findCollectionByNameOrId('project_layouts'));
  }
);
