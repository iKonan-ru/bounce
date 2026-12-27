import { Folder, GripVertical } from 'lucide-react';
import type { ReactNode } from 'react';
import type { LayoutItem, Project } from '@/entities/project';
import { ProjectAvatar } from '@/entities/project';
import { GROUP_ROWS } from '@/shared/constants';
import { SortableList } from '@/shared/ui';
import { cn } from '@/shared/utils';
import { ORDER_PRESS_DELAY_MS } from '../constants/layout';
import type {
  OrderListProps,
  OrderRowProps,
  ProjectsOrderProps,
} from '../types/layout';
import { OrderPart } from '../types/layout';

/** Проекты как элементы переставляемого списка */
function getOrderItems(projects: readonly Project[]): LayoutItem[] {
  return projects.map((project) => ({ id: project.id, project }));
}

/** Строка проекта или группы */
function OrderRow({ item }: OrderRowProps): ReactNode {
  return (
    <div className="flex cursor-grab items-center gap-3 px-4 py-2.5 active:cursor-grabbing">
      <GripVertical className="-mx-1 size-4 shrink-0 text-dim" />
      {item.project ? (
        <ProjectAvatar project={item.project} className="size-9 rounded-lg" />
      ) : (
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-groove text-dim">
          <Folder className="size-4" strokeWidth={1.75} />
        </span>
      )}
      <span className="min-w-0 truncate font-medium">
        {(item.project ?? item.group).name}
      </span>
    </div>
  );
}

/** Один список с заголовком; если переставлять нечего, не показывается */
function OrderList({ title, items, onReorder }: OrderListProps): ReactNode {
  if (items.length < 2) {
    return null;
  }

  return (
    <section aria-label={title}>
      <h2 className="mb-2 truncate text-sm font-medium text-dim">{title}</h2>
      <SortableList
        items={[...items]}
        onReorder={onReorder}
        isWhole
        pressDelay={ORDER_PRESS_DELAY_MS}
        className={cn(GROUP_ROWS, 'ring-2 ring-ring/40 dark:ring-ring/50')}
      >
        {(item) => <OrderRow item={item} />}
      </SortableList>
    </section>
  );
}

/** Режим порядка: общий список и списки внутри групп; закреплённые переставляются отдельно */
export function ProjectsOrder({
  pinned,
  items,
  onOrderChange,
}: ProjectsOrderProps): ReactNode {
  return (
    <div className="flex flex-col gap-5">
      <OrderList
        title="Закреплённые"
        items={getOrderItems(pinned)}
        onReorder={(from, to) =>
          onOrderChange(null, OrderPart.Pinned, from, to)
        }
      />
      <OrderList
        title="Группы и проекты"
        items={items}
        onReorder={(from, to) => onOrderChange(null, OrderPart.Rest, from, to)}
      />
      {items
        .flatMap((item) => item.group ?? [])
        .map((group) => (
          <div key={group.id} className="flex flex-col gap-3">
            <OrderList
              title={`${group.name}: закреплённые`}
              items={getOrderItems(group.pinned)}
              onReorder={(from, to) =>
                onOrderChange(group.id, OrderPart.Pinned, from, to)
              }
            />
            <OrderList
              title={group.name}
              items={getOrderItems(group.projects)}
              onReorder={(from, to) =>
                onOrderChange(group.id, OrderPart.Rest, from, to)
              }
            />
          </div>
        ))}
    </div>
  );
}
