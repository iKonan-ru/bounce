import { Download, FileText, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn, getFileSizeLabel } from '@/shared/utils';
import type { DocumentRowProps } from '../types/attachments';

/** Документ: значок, имя и размер; отправленный скачивается нажатием, выбранный можно убрать */
export function DocumentRow({
  name,
  size,
  downloadUrl,
  onRemove,
}: DocumentRowProps): ReactNode {
  const rowClassName = cn(
    'flex items-center gap-3 rounded-xl bg-console/70 p-1.5 pr-2 ring-1 ring-border/60 dark:bg-black/15 dark:ring-border/40',
    { 'transition-colors hover:bg-groove/60': downloadUrl }
  );
  const content = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-groove text-dim">
        <FileText className="size-4" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium" title={name}>
          {name}
        </span>
        {size !== undefined && (
          <span className="block text-[0.6875rem] text-dim tabular-nums">
            {getFileSizeLabel(size)}
          </span>
        )}
      </span>
    </>
  );

  if (downloadUrl) {
    return (
      <a
        href={downloadUrl}
        download={name}
        aria-label={`Скачать ${name}`}
        className={rowClassName}
      >
        {content}
        <span className="flex size-8 shrink-0 items-center justify-center text-dim">
          <Download className="size-4" />
        </span>
      </a>
    );
  }

  return (
    <div className={rowClassName}>
      {content}
      {onRemove && (
        <button
          type="button"
          aria-label={`Убрать ${name}`}
          onClick={onRemove}
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-dim transition-colors hover:bg-led-red/10 hover:text-led-red"
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </div>
  );
}
