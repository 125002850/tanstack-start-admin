import type { ComponentProps } from 'react';

import { cn } from '@/lib/utils';

/** 圆点对齐首行中心；有顶部留白的内容通过 --timeline-marker-offset 调整。 */
function Timeline({ className, ...props }: ComponentProps<'ol'>) {
  return (
    <ol
      data-slot='timeline'
      className={cn(
        'flex min-w-0 flex-col [--timeline-gap:1rem] [--timeline-marker-offset:0.75rem]',
        className
      )}
      {...props}
    />
  );
}

function TimelineItem({
  active = false,
  children,
  className,
  ...props
}: ComponentProps<'li'> & { readonly active?: boolean }) {
  return (
    <li
      data-slot='timeline-item'
      data-active={active || undefined}
      className={cn(
        'group/timeline-item relative grid min-w-0 grid-cols-[0.5rem_minmax(0,1fr)] gap-x-3 pb-(--timeline-gap) last:pb-0',
        className
      )}
      {...props}
    >
      <span aria-hidden='true' className='pointer-events-none absolute inset-y-0 left-0 w-2'>
        <span
          data-slot='timeline-connector'
          className='bg-border absolute top-(--timeline-marker-offset) left-1/2 h-full w-px -translate-x-1/2 group-last/timeline-item:hidden'
        />
        <span
          data-slot='timeline-indicator'
          className={cn(
            'bg-background absolute top-(--timeline-marker-offset) left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border',
            active && 'border-primary bg-primary'
          )}
        />
      </span>
      <div data-slot='timeline-content' className='col-start-2 min-w-0'>
        {children}
      </div>
    </li>
  );
}

export { Timeline, TimelineItem };
