import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import type { SelectButtonProps } from '../types/select-button';
import { cn } from '../utils/cn';
import { Button } from './kit/button';

/**
 * Кнопка любого выбора: значение и стрелка, заливка при наведении и пока выбор открыт
 *
 * Единый вид статуса, исполнителей, срока, тональности и остальных списков
 */
export function SelectButton({
  isDim,
  hasChevron = true,
  className,
  children,
  ...props
}: SelectButtonProps): ReactNode {
  return (
    <Button
      type="button"
      variant="ghost"
      className={cn(
        '-mr-2 h-9 min-w-0 shrink gap-2 px-2 font-normal',
        { 'text-dim': isDim },
        className
      )}
      {...props}
    >
      {children}
      {hasChevron && <ChevronDown className="size-4 shrink-0 text-dim" />}
    </Button>
  );
}
