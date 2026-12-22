/// <reference path="../pb_data/types.d.ts" />

// Сессия живёт 30 дней с последнего продления токена (features/auth/api/auth.ts): перерыв в
// несколько дней не заставляет входить заново. Отключение учётной записи, смена пароля и сброс 2FA
// по-прежнему закрывают сессии сразу.

/** Срок сессии, секунды: 30 дней */
const SESSION_DURATION = 30 * 24 * 60 * 60;

/** Прежний срок, секунды: 5 дней - значение PocketBase 0.40 по умолчанию */
const PREVIOUS_SESSION_DURATION = 5 * 24 * 60 * 60;

/** Задать срок сессии пользователей */
function setSessionDuration(app, duration) {
  const users = app.findCollectionByNameOrId('users');
  users.authToken.duration = duration;
  app.save(users);
}

migrate(
  (app) => {
    setSessionDuration(app, SESSION_DURATION);
  },
  (app) => {
    setSessionDuration(app, PREVIOUS_SESSION_DURATION);
  }
);
