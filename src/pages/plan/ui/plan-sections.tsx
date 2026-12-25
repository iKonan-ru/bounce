import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { BUCKET_LABEL, GROUP_ROWS } from '@/shared/constants';
import { Bucket } from '@/shared/types';
import { Collapse } from '@/shared/ui';
import { cn } from '@/shared/utils';
import type {
  CollapsedSectionProps,
  PlanGroupSectionProps,
  PlanListProps,
} from '../types/plan';

/** Карточка со строками дел */
function PlanList({ entries, renderEntry }: PlanListProps): ReactNode {
  return (
    <ul className={GROUP_ROWS}>
      {entries.map((entry) => (
        <li key={entry.id} className="animate-enter">
          {renderEntry(entry)}
        </li>
      ))}
    </ul>
  );
}

/** Группа одного срока: просроченное - красным */
export function PlanGroupSection({
  group,
  renderEntry,
}: PlanGroupSectionProps): ReactNode {
  const titleClassName = cn('font-semibold', {
    'text-led-red': group.bucket === Bucket.Overdue,
  });

  return (
    <section>
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3 px-1">
        <h3 className={titleClassName}>{BUCKET_LABEL[group.bucket]}</h3>
        <span className="text-sm text-dim tabular-nums">
          {group.items.length}
        </span>
      </div>
      <PlanList entries={group.items} renderEntry={renderEntry} />
    </section>
  );
}

/** Группа внизу раздела, которую раскрывают нажатием: "Без срока", "Сделано" */
export function CollapsedSection({
  title,
  isOpen,
  onToggle,
  entries,
  renderEntry,
}: CollapsedSectionProps): ReactNode {
  if (entries.length === 0) {
    return null;
  }

  const chevronClassName = cn('size-4 transition-transform duration-200', {
    'rotate-180': isOpen,
  });

  return (
    <section>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex min-h-11 items-center gap-2 rounded-lg px-1 text-dim transition-colors hover:text-ink md:min-h-9"
      >
        <ChevronDown className={chevronClassName} />
        {title}
        <span className="text-sm tabular-nums">{entries.length}</span>
      </button>
      <Collapse isOpen={isOpen}>
        {/* Collapse обрезает края: место под обводку карточки */}
        <div className="p-px">
          <PlanList entries={entries} renderEntry={renderEntry} />
        </div>
      </Collapse>
    </section>
  );
}
