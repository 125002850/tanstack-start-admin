import { zhCN } from 'date-fns/locale';
import * as React from 'react';

import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { TEMPORAL_CALENDAR_CLASS_NAMES } from './temporal-calendar-layout';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

interface DateTimePickerProps {
  readonly ariaLabel: string;
  readonly className?: string;
  readonly disabled?: boolean;
  readonly id?: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly value: string;
}

interface DateTimeParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hour: number;
  readonly minute: number;
}

const DATE_TIME_LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;
const TIME_PATTERN = /^(\d{2}):(\d{2})/;

function parseDateTimeLocal(value: string): DateTimeParts | null {
  const match = DATE_TIME_LOCAL_PATTERN.exec(value);
  if (match === null) return null;
  const parts: DateTimeParts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5])
  };
  if (!isValidParts(parts)) return null;
  return parts;
}

function isValidParts(parts: DateTimeParts): boolean {
  if (parts.hour > 23 || parts.minute > 59) return false;
  const date = new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return (
    date.getFullYear() === parts.year &&
    date.getMonth() === parts.month - 1 &&
    date.getDate() === parts.day
  );
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function formatDateTimeLocal(parts: DateTimeParts): string {
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function toLocalDate(parts: DateTimeParts): Date {
  return new Date(parts.year, parts.month - 1, parts.day);
}

export function DateTimePicker({
  ariaLabel,
  className,
  disabled = false,
  id,
  onChange,
  placeholder = '选择日期和时间',
  value
}: DateTimePickerProps) {
  const generatedId = React.useId();
  const timeInputId = `${id ?? generatedId}-time`;
  const [open, setOpen] = React.useState(false);
  const parts = parseDateTimeLocal(value);
  const selectedDate = parts ? toLocalDate(parts) : undefined;
  const timeValue = parts ? `${pad(parts.hour)}:${pad(parts.minute)}` : '';
  const [displayMonth, setDisplayMonth] = React.useState(() =>
    startOfMonth(selectedDate ?? new Date())
  );

  React.useEffect(() => {
    const next = parseDateTimeLocal(value);
    if (next) setDisplayMonth(startOfMonth(toLocalDate(next)));
  }, [value]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const next = parseDateTimeLocal(value);
      setDisplayMonth(startOfMonth(next ? toLocalDate(next) : new Date()));
    }
    setOpen(nextOpen);
  };

  const selectDate = (date: Date | undefined) => {
    if (date === undefined) return;
    const time = parts ?? { hour: 0, minute: 0 };
    onChange(
      formatDateTimeLocal({
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        day: date.getDate(),
        hour: time.hour,
        minute: time.minute
      })
    );
    setDisplayMonth(startOfMonth(date));
  };

  const changeTime = (time: string) => {
    if (parts === null) return;
    const match = TIME_PATTERN.exec(time);
    if (match === null) return;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour > 23 || minute > 59) return;
    onChange(formatDateTimeLocal({ ...parts, hour, minute }));
  };

  return (
    <Popover onOpenChange={handleOpenChange} open={open}>
      <PopoverTrigger asChild>
        <Button
          aria-expanded={open}
          aria-haspopup='dialog'
          aria-label={ariaLabel}
          className={cn(
            'w-full justify-start font-normal tabular-nums',
            value.length === 0 && 'text-muted-foreground',
            className
          )}
          disabled={disabled}
          id={id}
          type='button'
          variant='outline'
        >
          <Icons.calendar className='size-4 shrink-0 opacity-70' />
          <span className='truncate'>
            {value.length === 0 ? placeholder : value.replace('T', ' ')}
          </span>
          <Icons.chevronDown className='ml-auto size-4 shrink-0 opacity-60' />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='start'
        className='max-h-[var(--radix-popover-content-available-height)] w-auto overflow-y-auto p-0'
        collisionPadding={8}
        sideOffset={6}
      >
        <Calendar
          classNames={TEMPORAL_CALENDAR_CLASS_NAMES}
          locale={zhCN}
          mode='single'
          month={displayMonth}
          onMonthChange={setDisplayMonth}
          onSelect={selectDate}
          selected={selectedDate}
        />
        <Separator />
        <div className='space-y-1.5 px-3 py-3'>
          <Label className='text-xs' htmlFor={timeInputId}>
            时间
          </Label>
          <div className='flex items-center gap-2 rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring px-2.5'>
            <Icons.clock aria-hidden='true' className='size-4 shrink-0 text-muted-foreground' />
            <Input
              aria-label={`${ariaLabel}时间`}
              className='border-0 bg-transparent px-0 tabular-nums shadow-none focus-visible:ring-0 dark:bg-transparent'
              disabled={selectedDate === undefined}
              id={timeInputId}
              onChange={(event) => changeTime(event.target.value)}
              step={60}
              type='time'
              value={timeValue}
            />
          </div>
        </div>
        <Separator />
        <div className='flex items-center justify-end gap-1.5 px-3 py-2'>
          {value.length === 0 ? null : (
            <Button onClick={() => onChange('')} size='sm' type='button' variant='ghost'>
              清空
            </Button>
          )}
          <Button onClick={() => handleOpenChange(false)} size='sm' type='button'>
            完成
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
