import type { ReactNode } from 'react';
import { useSegmentedIndicator } from '../hooks/use-segmented-indicator';
import type {
  FilterTabButtonProps,
  FilterTabsProps,
} from '../types/filter-tabs';
import { cn } from '../utils/cn';
import { FadeScroller } from './fade-scroller';

/** Кнопка фильтра со счётчиком */
function FilterTabButton<Value extends string>({
  option,
  isActive,
  onSelect,
}: FilterTabButtonProps<Value>): ReactNode {
  const buttonClassName = cn(
    'flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors',
    {
      'bg-groove font-medium text-ink': isActive,
      'text-dim hover:bg-groove/50 hover:text-ink': !isActive,
    }
  );
  const onButtonClick = (): void => {
    onSelect(option.value);
  };

  return (
    <button
      type="button"
      aria-pressed={isActive}
      data-selected={isActive}
      onClick={onButtonClick}
      className={buttonClassName}
    >
      {option.label}
      <span className="text-xs text-dim tabular-nums">{option.count}</span>
    </button>
  );
}

/**
 * Полоса фильтров над списком: одна для песен, видео, задач и дел
 *
 * На узком экране прокручивается вбок, кнопка справа (children) остаётся на месте
 */
export function FilterTabs<Value extends string>({
  options,
  value,
  onChange,
  isDisabled = false,
  children,
}: FilterTabsProps<Value>): ReactNode {
  const barRef = useSegmentedIndicator<HTMLDivElement>();
  const scrollerClassName = cn('transition-opacity', {
    'pointer-events-none opacity-40': isDisabled,
  });

  return (
    <div className="mb-3 flex items-center gap-2">
      <FadeScroller className={scrollerClassName}>
        <div
          ref={barRef}
          inert={isDisabled}
          className="filter-motion segmented-motion relative isolate flex w-max min-w-full gap-1"
        >
          <span aria-hidden="true" className="segmented-indicator" />
          {options.map((option) => (
            <FilterTabButton
              key={option.value}
              option={option}
              isActive={option.value === value}
              onSelect={onChange}
            />
          ))}
        </div>
      </FadeScroller>
      {children}
    </div>
  );
}
