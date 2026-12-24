import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { GROUP_ROWS } from '@/shared/constants';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  PropRow,
  Section,
} from '@/shared/ui';
import { Link } from '@tanstack/react-router';
import { LINK_ROW_CLASS_NAME, TOTP_CODE_LENGTH } from '../constants/me';
import { useDisableTotp } from '../hooks/use-disable-totp';
import type { TotpSectionProps } from '../types/me';

/** Вход с кодом: подключить, а необязательную - и отключить */
export function TotpSection({ me }: TotpSectionProps): ReactNode {
  if (!me.isTotpEnabled) {
    return (
      <Section title="Вход с кодом (2FA)">
        <div className={GROUP_ROWS}>
          <Link to="/setup-2fa" className={LINK_ROW_CLASS_NAME}>
            <span className="flex-1">Подключить</span>
            <ChevronRight className="size-4 text-dim/60" />
          </Link>
        </div>
      </Section>
    );
  }

  return (
    <Section title="Вход с кодом (2FA)">
      <div className={GROUP_ROWS}>
        <PropRow label="Подключён">
          {!me.isTotpRequired && <DisableTotp />}
        </PropRow>
      </div>
    </Section>
  );
}

/** Кнопка и окно отключения: нужен код, чтобы 2FA не снял тот, кто взял чужой телефон */
function DisableTotp(): ReactNode {
  const state = useDisableTotp();

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="-mr-2 text-dim"
        onClick={state.onOpenClick}
      >
        Отключить
      </Button>
      <Dialog open={state.isOpen} onOpenChange={state.onOpenChange}>
        <DialogContent>
          <form onSubmit={state.onFormSubmit} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Отключить 2FA?</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="disable-code">
                Код из приложения-аутентификатора
              </Label>
              <Input
                id="disable-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={TOTP_CODE_LENGTH}
                required
                value={state.code}
                onChange={state.onCodeChange}
                className="text-center text-2xl tracking-[0.4em]"
              />
            </div>
            {state.error && (
              <p className="text-sm text-led-red">{state.error}</p>
            )}
            <DialogFooter>
              <Button
                type="submit"
                variant="destructive"
                disabled={state.isSubmitDisabled}
              >
                Отключить
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
