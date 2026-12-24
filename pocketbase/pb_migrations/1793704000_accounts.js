/// <reference path="../pb_data/types.d.ts" />

// Удаление учётной записи (pb_hooks/accounts.pb.js).
//
// users.invited_by - кто добавил человека или чьё приглашение он принял: удалить его могут этот
// человек и администратор. Поле ставит сервер (pb_hooks/users.pb.js, lib/access-links.js).
// users.deleted - на человека ссылаются оставшиеся записи: от учётной записи сохраняется только
// подпись "Удалённый пользователь", войти в неё и изменить её нельзя.

/** Кого видит администратор: перед этим условием добавляются приглашённые */
const ADMIN_SEES =
  '(id = @request.auth.id || @request.auth.is_admin = true || ';

/** То же и тот, кто пригласил: человек мог уйти из общего проекта */
const INVITER_SEES = `${ADMIN_SEES}invited_by = @request.auth.id || `;

/** Служебные поля в запросе не передаются */
const LOCKED =
  ' && @request.body.invited_by:isset = false && @request.body.deleted:isset = false';

/** Удалённую учётную запись не изменить */
const NOT_DELETED = ' && deleted = false';

/** Убрать из людей проекта тех, кого уже нет: с ними проект не сохраняется */
const CLEAN_PEOPLE_SQL = `
  UPDATE projects SET people = (
    SELECT json_group_array(item.value)
    FROM json_each(projects.people) AS item
    JOIN users ON users.id = item.value
  )`;

migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.fields.add(
      new Field({
        name: 'invited_by',
        type: 'relation',
        collectionId: users.id,
        maxSelect: 1,
      })
    );
    users.fields.add(new Field({ name: 'deleted', type: 'bool' }));
    app.save(users);

    users.listRule = users.listRule.replace(ADMIN_SEES, INVITER_SEES);
    users.viewRule = users.viewRule.replace(ADMIN_SEES, INVITER_SEES);
    users.createRule = `${users.createRule}${LOCKED}`;
    users.updateRule = `${users.updateRule}${LOCKED}${NOT_DELETED}`;
    app.save(users);
    app.db().newQuery(CLEAN_PEOPLE_SQL).execute();
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.listRule = users.listRule.replace(INVITER_SEES, ADMIN_SEES);
    users.viewRule = users.viewRule.replace(INVITER_SEES, ADMIN_SEES);
    users.createRule = users.createRule.replace(LOCKED, '');
    users.updateRule = users.updateRule.replace(`${LOCKED}${NOT_DELETED}`, '');
    app.save(users);

    users.fields.removeByName('invited_by');
    users.fields.removeByName('deleted');
    app.save(users);
  }
);
