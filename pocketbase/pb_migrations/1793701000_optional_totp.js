/// <reference path="../pb_data/types.d.ts" />

// 2FA обязательна администраторам и тем, кто может создавать проекты; остальные подключают её по
// желанию. То же условие в хуках - pb_hooks/lib/access.js, в приложении - shared/api/session.ts.

/** Прежнее условие: 2FA подключена у каждого */
const TOTP_ENABLED = '@request.auth.totp_enabled = true';

/** Новое условие: 2FA подключена или не обязательна */
const TOTP_SATISFIED =
  '(@request.auth.totp_enabled = true || (@request.auth.is_admin = false && @request.auth.can_create_projects = false))';

/** Правила доступа коллекции */
const RULES = [
  'listRule',
  'viewRule',
  'createRule',
  'updateRule',
  'deleteRule',
];

/** Заменить условие во всех правилах всех коллекций */
function replaceCondition(app, from, to) {
  for (const collection of app.findAllCollections()) {
    let isChanged = false;
    for (const key of RULES) {
      const rule = collection[key];

      if (rule && rule.includes(from)) {
        collection[key] = rule.split(from).join(to);
        isChanged = true;
      }
    }

    if (isChanged) {
      app.save(collection);
    }
  }
}

migrate(
  (app) => {
    replaceCondition(app, TOTP_ENABLED, TOTP_SATISFIED);
  },
  (app) => {
    replaceCondition(app, TOTP_SATISFIED, TOTP_ENABLED);
  }
);
