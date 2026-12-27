import { AccountState } from '@/features/auth';
import type { AccessClosedText, ClosedAccountState } from '../types/login';

/** Всё, что не цифра: в поле кода остаются только цифры */
export const NON_DIGIT_RE = /\D/g;

/** Что сказать человеку, которому закрыли доступ */
export const ACCESS_CLOSED_TEXT: Record<ClosedAccountState, AccessClosedText> =
  {
    [AccountState.Blocked]: {
      title: 'Доступ закрыт',
      text: 'Администратор закрыл вам вход в Bounce. Всё, что вы сделали, сохранилось. Чтобы вернуть доступ, напишите администратору.',
    },
    [AccountState.Deleted]: {
      title: 'Учётная запись удалена',
      text: 'Войти с ней больше нельзя. Чтобы вернуться, попросите новое приглашение у владельца проекта.',
    },
  };
