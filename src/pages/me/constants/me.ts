import { ThemeChoice } from '@/features/theme';
import { Collections } from '@/shared/api';
import { PushState } from '@/shared/types';
import type { Crumb, FileRecord } from '@/shared/types';
import type { ChoiceOption } from '../types/me';

/** Варианты темы */
export const THEME_OPTIONS: readonly ChoiceOption<ThemeChoice>[] = [
  { value: ThemeChoice.System, label: 'Как в системе' },
  { value: ThemeChoice.Light, label: 'Светлая' },
  { value: ThemeChoice.Dark, label: 'Тёмная' },
];

/** Строка-ссылка в группе "Управление" */
export const LINK_ROW_CLASS_NAME =
  'flex min-h-12 items-center gap-3 px-4 transition-colors hover:bg-groove/40 md:min-h-11';

/** Профиль - корень пути: хлебных крошек нет */
export const NO_CRUMBS: readonly Crumb[] = [];

/** Поле аватара в записи пользователя */
export const AVATAR_FIELD = 'avatar';

/** Уменьшенные копии аватара, которые нужны сразу после загрузки */
export const AVATAR_THUMBS: readonly string[] = ['96x96', '256x256'];

/** Запись-заглушка для загрузки аватара, пока нет входа */
export const EMPTY_USER_RECORD: FileRecord = {
  id: '',
  collectionId: '',
  collectionName: Collections.Users,
};

/** Самый короткий новый пароль */
export const MIN_PASSWORD_LENGTH = 8;

/** Всё, что не цифра: в поле кода остаются только цифры */
export const NON_DIGIT_RE = /\D/g;

/** Сколько цифр в коде 2FA */
export const TOTP_CODE_LENGTH = 6;

/** Подпись под переключателем уведомлений: когда придут или что сделать, чтобы их включить */
export const PUSH_HINT: Record<PushState, string> = {
  [PushState.On]: 'Когда вас назначили или упомянули',
  [PushState.Off]: 'Когда вас назначили или упомянули',
  [PushState.Denied]:
    'Запрещены в настройках. Разрешите уведомления для Bounce и вернитесь сюда',
  [PushState.NeedsInstall]:
    'Сначала добавьте Bounce на экран "Домой": кнопка "Поделиться", затем "На экран Домой". Откройте его оттуда',
  [PushState.Unsupported]: 'Этот браузер не умеет показывать уведомления',
};
