import QRCode from 'qrcode';
import type { FormEvent, ChangeEvent } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import { startTotpSetup, enableTotp } from '@/features/auth';
import { queryKeys } from '@/shared/api';
import { useMe } from '@/shared/hooks';
import { copyText, takeReturn } from '@/shared/utils';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import {
  PROFILE_PATH,
  QR_MARGIN,
  QR_WIDTH,
  SECRET_GROUP_RE,
  SECRET_GROUP_REPLACEMENT,
  NON_DIGIT_RE,
  TOTP_CODE_LENGTH,
} from '../constants/setup-2fa';
import type {
  TotpSetupWithQr,
  UseSetupTotpPageResult,
} from '../types/setup-2fa';

/** Получить ключ 2FA и нарисовать его QR-код */
async function fetchTotpSetup(): Promise<TotpSetupWithQr> {
  const setup = await startTotpSetup();
  const qr = await QRCode.toDataURL(setup.uri, {
    margin: QR_MARGIN,
    width: QR_WIDTH,
  });

  return { ...setup, qr };
}

/** Ключ группами по 4 знака - удобнее переписывать руками */
function getGroupedSecret(secret: string | undefined): string | undefined {
  if (secret === undefined) {
    return undefined;
  }

  return secret.replace(SECRET_GROUP_RE, SECRET_GROUP_REPLACEMENT).trim();
}

/** Ключ 2FA и его подтверждение кодом из приложения */
export function useSetupTotpPage(): UseSetupTotpPageResult {
  const me = useMe();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isQrShown, setIsQrShown] = useState(false);
  const isTotpRequired = me?.isTotpRequired === true;
  const shouldStartSetup = me !== null && !me.isTotpEnabled;

  // неподтверждённый ключ один и тот же: телефон может перезагрузить приложение, пока человек в
  // аутентификаторе
  const setup = useQuery({
    queryKey: queryKeys.totpSetup(me?.id),
    queryFn: fetchTotpSetup,
    enabled: shouldStartSetup,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
  });

  const enable = useMutation({
    mutationFn: (): Promise<boolean> => enableTotp(code),
    onSuccess: async (isEnabled) => {
      if (isEnabled) {
        const href = isTotpRequired ? takeReturn() : PROFILE_PATH;
        await navigate({ href, replace: true });

        return;
      }

      setCode('');
      setError(
        'Код не подошёл. Проверьте, что время на телефоне выставлено автоматически.'
      );
    },
    onError: () => {
      setError('Сервер не отвечает. Проверьте соединение.');
    },
  });

  const onFormSubmit = (event: FormEvent): void => {
    event.preventDefault();
    setError('');
    enable.mutate();
  };

  const onCodeChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setCode(event.target.value.replace(NON_DIGIT_RE, ''));
  };

  const onQrShow = (): void => {
    setIsQrShown(true);
  };

  const onSecretCopy = async (): Promise<void> => {
    if (!setup.data) {
      return;
    }

    if (await copyText(setup.data.secret)) {
      toast.success('Ключ скопирован');

      return;
    }

    toast.error('Не удалось скопировать');
  };

  const isCodeIncomplete = code.length !== TOTP_CODE_LENGTH;
  const isSubmitDisabled = !setup.data || enable.isPending || isCodeIncomplete;

  return {
    isLoggedOut: me === null,
    isTotpEnabled: me?.isTotpEnabled === true,
    isTotpRequired,
    uri: setup.data?.uri,
    isQrShown,
    onQrShow,
    onSecretCopy,
    qr: setup.data?.qr,
    isSetupError: setup.isError,
    secret: getGroupedSecret(setup.data?.secret),
    code,
    error,
    isEnabling: enable.isPending,
    isSubmitDisabled,
    onCodeChange,
    onFormSubmit,
  };
}
