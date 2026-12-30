import { Eye, EyeOff } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';
import { useState } from 'react';
import type { PasswordInputProps } from '../types/password-input';
import { cn } from '../utils/cn';
import { Button } from './kit/button';
import { Input } from './kit/input';

/** Поле пароля с кнопкой "показать": опечатку видно до отправки */
export function PasswordInput({
  className,
  secretName = 'пароль',
  ...props
}: PasswordInputProps): ReactNode {
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeOff : Eye;
  // у Edge в поле пароля свой глазик: второй рядом не нужен
  const inputClassName = cn('pr-12 [&::-ms-reveal]:hidden', className);

  const onToggleClick = (): void => setIsVisible(!isVisible);
  /** Курсор остаётся в поле, и клавиатура телефона не закрывается */
  const onToggleMouseDown = (event: MouseEvent): void => event.preventDefault();

  return (
    <div className="relative">
      <Input
        {...props}
        type={isVisible ? 'text' : 'password'}
        autoCapitalize="none"
        spellCheck={false}
        className={inputClassName}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`${isVisible ? 'Скрыть' : 'Показать'} ${secretName}`}
        className="absolute inset-y-0 right-0.5 my-auto text-dim"
        onMouseDown={onToggleMouseDown}
        onClick={onToggleClick}
      >
        <Icon />
      </Button>
    </div>
  );
}
