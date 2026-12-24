// Доступ к данным в хуках - то же условие, что в правилах коллекций
// (pb_migrations/1793701000_optional_totp.js).

/** 2FA обязательна администраторам и тем, кто может создавать проекты */
function checkIsTotpRequired(user) {
  return user.getBool('is_admin') || user.getBool('can_create_projects');
}

/** Пользователь действует, и 2FA у него подключена или не обязательна */
function checkIsConfirmed(user) {
  if (user.getBool('disabled')) {
    return false;
  }

  return user.getBool('totp_enabled') || !checkIsTotpRequired(user);
}

module.exports = { checkIsTotpRequired, checkIsConfirmed };
