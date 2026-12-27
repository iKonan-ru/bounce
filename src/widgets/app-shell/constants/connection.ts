import { SECOND_MS } from '@/shared/constants';
import type { ConnectionText } from '../types/connection';

/** Сколько ждать первых данных, прежде чем сказать, что связи нет: запрос может просто висеть */
export const CONNECTION_WAIT_MS = 10 * SECOND_MS;

/** Как часто связь проверяется сама, пока открыт экран "нет связи" */
export const CONNECTION_CHECK_MS = 20 * SECOND_MS;

/** Устройство не в сети */
export const NO_INTERNET: ConnectionText = {
  title: 'Нет интернета',
  text: 'Проверьте Wi-Fi или мобильную сеть. Bounce откроется сам, как только связь появится.',
};

/** Сеть у устройства есть, но сервер не отвечает */
export const NO_SERVER: ConnectionText = {
  title: 'Нет связи с Bounce',
  text: 'Проверьте интернет или подождите пару минут. Bounce откроется сам, как только связь появится.',
};
