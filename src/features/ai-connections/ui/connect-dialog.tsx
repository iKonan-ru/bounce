import { Plug } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  SectionButton,
} from '@/shared/ui';
import { MCP_PATH, NAME_MAX_LENGTH } from '../constants/ai-connections';
import { useKeyForm } from '../hooks/use-key-form';
import { CopyField } from './copy-field';

/** Кнопка и окно подключения: адрес для ChatGPT и Claude, ключ для остальных */
export function ConnectDialog(): ReactNode {
  const [isOpen, setIsOpen] = useState(false);

  const onOpenClick = (): void => {
    setIsOpen(true);
  };

  return (
    <>
      <SectionButton icon={<Plug />} onClick={onOpenClick}>
        Подключить
      </SectionButton>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Подключить ИИ</DialogTitle>
          </DialogHeader>
          <CopyField
            label="Адрес для ChatGPT и Claude"
            value={`${window.location.origin}${MCP_PATH}`}
            copiedText="Адрес скопирован"
          />
          <p className="text-sm text-dim">
            Добавьте этот адрес в настройках ChatGPT или Claude как свой
            коннектор. Откроется Bounce и спросит разрешение.
          </p>
          <KeyForm />
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Ключ для приложений, которые не умеют входить через Bounce */
function KeyForm(): ReactNode {
  const form = useKeyForm();

  if (form.key) {
    return (
      <div className="flex flex-col gap-2 border-t pt-4">
        <CopyField
          label={`Ключ: ${form.name.trim()}`}
          value={form.key}
          copiedText="Ключ скопирован"
          secretName="ключ"
        />
        <p className="text-sm text-dim">
          Сохраните его сейчас: после закрытия окна ключ не показать снова. С
          ним можно читать ваши проекты, никому его не отправляйте.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={form.onFormSubmit}
      className="flex flex-col gap-2 border-t pt-4"
    >
      <Label htmlFor="ai-key-name">Ключ для другого приложения</Label>
      <div className="flex gap-2">
        <Input
          id="ai-key-name"
          required
          autoComplete="off"
          placeholder="Название"
          maxLength={NAME_MAX_LENGTH}
          value={form.name}
          onChange={form.onNameChange}
          className="min-w-0 flex-1"
        />
        <Button
          type="submit"
          variant="secondary"
          className="h-11"
          disabled={form.isSubmitDisabled}
        >
          Создать ключ
        </Button>
      </div>
    </form>
  );
}
