import { Copy, ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { logout } from '@/features/auth';
import { Logo, Label, Input, Button } from '@/shared/ui';
import { cn } from '@/shared/utils';
import { Link, Navigate } from '@tanstack/react-router';
import { PROFILE_PATH } from '../constants/setup-2fa';
import { useSetupTotpPage } from '../hooks/use-setup-totp-page';
import type { SetupKeyProps } from '../types/setup-2fa';

/**
 * Ключ для приложения-аутентификатора
 *
 * На телефоне аутентификатор обычно на нём же: сначала кнопка, которая его открывает, а QR-код -
 * по нажатию. На компьютере сразу QR-код: его снимают телефоном
 */
function SetupKey({
  qr,
  uri,
  isError,
  secret,
  isQrShown,
  onQrShow,
  onSecretCopy,
}: SetupKeyProps): ReactNode {
  const qrClassName = cn('md:block', { hidden: !isQrShown });
  const qrImage = qr ? (
    <img
      src={qr}
      alt="QR-код для приложения-аутентификатора"
      width={200}
      height={200}
      className="rounded-md bg-white p-2"
    />
  ) : (
    <div className="size-[200px] animate-pulse rounded-md bg-groove" />
  );

  return (
    <div className="mt-6 flex flex-col items-center gap-3 rounded-xl bg-panel p-4">
      {uri && (
        <Button asChild size="lg" className="w-full md:hidden">
          <a href={uri}>
            <ExternalLink data-icon="inline-start" />
            Открыть аутентификатор
          </a>
        </Button>
      )}
      <div className={qrClassName}>{qrImage}</div>
      {isError && (
        <p className="text-sm text-led-red">
          Ключ не получен. Обновите страницу.
        </p>
      )}
      {secret && (
        <>
          <p className="text-center text-xs text-dim">
            Или добавьте ключ вручную:
            <br />
            <span className="font-mono text-sm text-ink select-all">
              {secret}
            </span>
          </p>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={onSecretCopy}
          >
            <Copy data-icon="inline-start" />
            Скопировать ключ
          </Button>
        </>
      )}
      {!isQrShown && (
        <Button
          type="button"
          variant="ghost"
          className="w-full md:hidden"
          onClick={onQrShow}
        >
          Показать QR-код
        </Button>
      )}
    </div>
  );
}

/** Подключение 2FA: обязательно администраторам и создателям проектов, остальным - по желанию */
export function SetupTotpPage(): ReactNode {
  const {
    isLoggedOut,
    isTotpEnabled,
    isTotpRequired,
    qr,
    uri,
    isQrShown,
    isSetupError,
    secret,
    code,
    error,
    isEnabling,
    isSubmitDisabled,
    onQrShow,
    onSecretCopy,
    onCodeChange,
    onFormSubmit,
  } = useSetupTotpPage();

  if (isLoggedOut) {
    return <Navigate to="/login" />;
  }

  if (isTotpEnabled) {
    return <Navigate to={isTotpRequired ? '/' : PROFILE_PATH} replace />;
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-10">
      <div className="mb-8 flex items-center gap-3">
        <Logo />
        <span className="text-2xl font-semibold tracking-tight">Bounce</span>
      </div>
      <h1 className="text-xl font-semibold">Подключите 2FA</h1>
      <p className="mt-2 text-sm text-dim">
        Добавьте Bounce в приложение-аутентификатор (Google Authenticator,
        1Password, Яндекс Ключ) и введите шесть цифр, которые оно покажет.
        {isTotpRequired && ' Без этого данные проектов недоступны.'}
      </p>

      <SetupKey
        qr={qr}
        uri={uri}
        isError={isSetupError}
        secret={secret}
        isQrShown={isQrShown}
        onQrShow={onQrShow}
        onSecretCopy={onSecretCopy}
      />

      <form onSubmit={onFormSubmit} className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="code">Код из приложения</Label>
          <Input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={onCodeChange}
            className="text-center text-2xl tracking-[0.4em]"
          />
        </div>
        {error && <p className="text-sm text-led-red">{error}</p>}
        <Button type="submit" size="lg" disabled={isSubmitDisabled}>
          Подключить
        </Button>
        {isTotpRequired ? (
          <Button
            type="button"
            variant="ghost"
            disabled={isEnabling}
            onClick={logout}
          >
            Выйти
          </Button>
        ) : (
          <Button asChild variant="ghost">
            <Link to={PROFILE_PATH}>Отмена</Link>
          </Button>
        )}
      </form>
    </div>
  );
}
