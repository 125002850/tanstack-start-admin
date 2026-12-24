import * as React from 'react';
import { useCommandState } from 'cmdk';

import { useTextOverflow } from '@/hooks/use-text-overflow';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

import { useOverlayPortalContainer } from './use-overlay-portal-container';

const LOAD_MORE_SCROLL_THRESHOLD_PX = 48;

export type ChoiceComboboxValue = string | number;

export type ChoiceComboboxOption<TValue extends ChoiceComboboxValue = string> = {
  value: TValue;
  label: string;
  /** 自定义选项文案展示；搜索、触发器和 Tooltip 仍使用 label。 */
  labelContent?: React.ReactNode;
  description?: string;
  keywords?: readonly string[];
  icon?: React.FC<React.SVGProps<SVGSVGElement>>;
  count?: number;
  group?: string;
  disabled?: boolean;
};

export type ChoiceComboboxLoadMoreProps = {
  disabled?: boolean;
  isLoading?: boolean;
  label: string;
  onClick: () => void;
  visible: boolean;
};

export type ChoiceComboboxSearchMode = 'none' | 'local' | 'remote';

export type ChoiceComboboxTriggerProps = Pick<
  React.ComponentProps<typeof Button>,
  | 'ref'
  | 'id'
  | 'type'
  | 'disabled'
  | 'aria-describedby'
  | 'aria-invalid'
  | 'aria-required'
  | 'aria-label'
>;

type ChoiceComboboxBaseProps<TValue extends ChoiceComboboxValue> = {
  options: readonly ChoiceComboboxOption<TValue>[];
  triggerLabel: string;
  placeholder: string;
  searchMode?: ChoiceComboboxSearchMode;
  searchPlaceholder?: string;
  emptyText?: string;
  loadingText?: string;
  errorText?: string;
  clearLabel?: string;
  allowEmpty?: boolean;
  disabled?: boolean;
  isLoading?: boolean;
  isError?: boolean;
  open?: boolean;
  inputValue?: string;
  loadMore?: ChoiceComboboxLoadMoreProps;
  id?: string;
  className?: string;
  contentClassName?: string;
  /** 指定弹层挂载容器，默认跟随最近的 Sheet 或 Dialog。 */
  portalContainer?: HTMLElement | null;
  /** 首选展开方向；需要固定方向时同时设置 avoidCollisions={false}。 */
  contentSide?: 'top' | 'right' | 'bottom' | 'left';
  /** 是否自动避让视口碰撞，默认 true。 */
  avoidCollisions?: boolean;
  /** 搜索框后、选项列表前的附加内容，可放置由调用方控制的选择操作。 */
  header?: React.ReactNode;
  /** 弹层底部的附加操作。 */
  children?: React.ReactNode;
  renderTrigger?: (props: ChoiceComboboxTriggerProps) => React.ReactElement;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
  onOpenChange?: (open: boolean) => void;
  onInputValueChange?: (value: string) => void;
  onEscapeKeyDown?: React.ComponentProps<typeof PopoverContent>['onEscapeKeyDown'];
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
};

export type SingleChoiceComboboxProps<TValue extends ChoiceComboboxValue = string> =
  ChoiceComboboxBaseProps<TValue> & {
    value: TValue | null;
    onValueChange: (value: TValue | null) => void;
  };

export type MultipleChoiceComboboxProps<TValue extends ChoiceComboboxValue = string> =
  ChoiceComboboxBaseProps<TValue> & {
    value: TValue[];
    maxSelected?: number;
    onValueChange: (value: TValue[]) => void;
  };

type ChoiceComboboxProps<TValue extends ChoiceComboboxValue> = ChoiceComboboxBaseProps<TValue> & {
  selectionMode: 'single' | 'multiple';
  values: TValue[];
  maxSelected?: number;
  onValuesChange: (values: TValue[]) => void;
};

function uniqueValues<TValue extends ChoiceComboboxValue>(values: readonly TValue[]) {
  return [...new Set(values)];
}

function getOptionKey(value: ChoiceComboboxValue) {
  return `${typeof value}:${String(value)}`;
}

function ChoiceOption({
  value,
  label,
  labelContent,
  description,
  selectionMode,
  keyboardNavigation,
  icon: OptionIcon,
  count,
  children,
  ...props
}: React.ComponentProps<typeof CommandItem> & {
  value: string;
  label: string;
  labelContent?: React.ReactNode;
  description?: string;
  selectionMode: 'single' | 'multiple';
  keyboardNavigation: boolean;
  icon?: React.FC<React.SVGProps<SVGSVGElement>>;
  count?: number;
}) {
  const { ref: labelRef, checkOverflow: checkLabelOverflow } = useTextOverflow('horizontal');
  const { ref: descriptionRef, checkOverflow: checkDescriptionOverflow } =
    useTextOverflow('horizontal');
  const checkOverflow = React.useCallback(
    () => checkLabelOverflow() || checkDescriptionOverflow(),
    [checkLabelOverflow, checkDescriptionOverflow]
  );
  const highlighted = useCommandState((state) => state.value === value);
  const [hoverOpen, setHoverOpen] = React.useState(false);
  const [keyboardOpen, setKeyboardOpen] = React.useState(false);
  React.useEffect(() => {
    setKeyboardOpen(keyboardNavigation && highlighted && checkOverflow());
  }, [keyboardNavigation, highlighted, label, description, checkOverflow]);

  const item = (
    <CommandItem value={value} {...props}>
      {children}
      <span
        className={cn(
          'flex min-w-0 items-center gap-2',
          selectionMode === 'single' && 'col-start-1 row-start-1'
        )}
      >
        {OptionIcon ? <OptionIcon className='size-4 shrink-0' /> : null}
        <span ref={labelRef} className='min-w-0 truncate'>
          {labelContent ?? label}
        </span>
        {count ? <span className='ml-auto font-mono text-xs'>{count}</span> : null}
      </span>
      {description ? (
        <span
          ref={descriptionRef}
          className={cn(
            'truncate text-xs text-muted-foreground',
            selectionMode === 'single' ? 'col-start-1' : 'col-start-2'
          )}
        >
          {description}
        </span>
      ) : null}
    </CommandItem>
  );
  return (
    <Tooltip
      open={keyboardNavigation ? keyboardOpen : hoverOpen}
      onOpenChange={(nextOpen) => {
        setHoverOpen(nextOpen && checkOverflow());
        if (!nextOpen) setKeyboardOpen(false);
      }}
    >
      {/* cmdk 会覆盖 Item 的 onPointerMove，触发层独立包裹整项。 */}
      <TooltipTrigger asChild>
        <div>{item}</div>
      </TooltipTrigger>
      <TooltipContent side='right' className='max-w-80 whitespace-normal break-words'>
        <div className='flex flex-col gap-1'>
          <span className='font-medium'>{label}</span>
          {description ? <span>{description}</span> : null}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

function ChoiceCombobox<TValue extends ChoiceComboboxValue>({
  options,
  values,
  selectionMode,
  maxSelected,
  triggerLabel,
  placeholder,
  searchMode = 'local',
  searchPlaceholder = `搜索${triggerLabel}`,
  emptyText = '未找到匹配项',
  loadingText = '正在加载',
  errorText = '加载失败',
  clearLabel = '清除选择',
  allowEmpty = true,
  disabled = false,
  isLoading = false,
  isError = false,
  open: controlledOpen,
  inputValue: controlledInputValue,
  loadMore,
  id,
  className,
  contentClassName,
  portalContainer: portalContainerOverride,
  contentSide,
  avoidCollisions,
  header,
  children,
  renderTrigger,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  'aria-required': ariaRequired,
  onOpenChange,
  onInputValueChange,
  onEscapeKeyDown,
  onKeyDown,
  onValuesChange
}: ChoiceComboboxProps<TValue>) {
  const [internalOpen, setInternalOpen] = React.useState(false);
  const [keyboardNavigation, setKeyboardNavigation] = React.useState(false);
  const [internalSearch, setInternalSearch] = React.useState('');
  const hasUserScrollIntentRef = React.useRef(false);
  const open = controlledOpen ?? internalOpen;
  const search = searchMode === 'none' ? '' : (controlledInputValue ?? internalSearch);
  const normalizedValues = React.useMemo(() => uniqueValues(values), [values]);
  const selectedValues = React.useMemo(() => new Set(normalizedValues), [normalizedValues]);
  const uniqueOptions = React.useMemo(() => {
    const seen = new Set<TValue>();
    return options.filter((option) => {
      if (seen.has(option.value)) return false;
      seen.add(option.value);
      return true;
    });
  }, [options]);
  const { container, getContainer, setTriggerNode, triggerRef } =
    useOverlayPortalContainer<HTMLButtonElement>();
  const portalContainer =
    portalContainerOverride !== undefined
      ? portalContainerOverride
      : open
        ? (container ?? getContainer())
        : container;
  const normalizedSearch = search.trim().toLowerCase();
  const filteredOptions = React.useMemo(() => {
    if (searchMode !== 'local' || !normalizedSearch) return uniqueOptions;

    return uniqueOptions.filter(
      (option) =>
        option.label.toLowerCase().includes(normalizedSearch) ||
        option.description?.toLowerCase().includes(normalizedSearch) ||
        String(option.value).toLowerCase().includes(normalizedSearch) ||
        option.keywords?.some((keyword) => keyword.toLowerCase().includes(normalizedSearch))
    );
  }, [normalizedSearch, searchMode, uniqueOptions]);
  const optionGroups = React.useMemo(() => {
    const groups = new Map<string | undefined, ChoiceComboboxOption<TValue>[]>();
    for (const option of filteredOptions) {
      const group = groups.get(option.group) ?? [];
      group.push(option);
      groups.set(option.group, group);
    }
    return [...groups];
  }, [filteredOptions]);
  const optionByValue = React.useMemo(
    () => new Map(uniqueOptions.map((option) => [option.value, option])),
    [uniqueOptions]
  );
  const selectedLabels = React.useMemo(
    () => normalizedValues.map((value) => optionByValue.get(value)?.label ?? String(value)),
    [normalizedValues, optionByValue]
  );
  const triggerProps: ChoiceComboboxTriggerProps = {
    ref: setTriggerNode,
    id,
    type: 'button',
    disabled,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
    'aria-required': ariaRequired,
    'aria-label': triggerLabel
  };

  const setSearch = React.useCallback(
    (nextSearch: string) => {
      if (searchMode === 'none') return;
      if (controlledInputValue === undefined) setInternalSearch(nextSearch);
      onInputValueChange?.(nextSearch);
    },
    [controlledInputValue, onInputValueChange, searchMode]
  );
  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (controlledOpen === undefined) setInternalOpen(nextOpen);
      onOpenChange?.(nextOpen);
      if (!nextOpen) {
        setSearch('');
        setKeyboardNavigation(false);
      }
    },
    [controlledOpen, onOpenChange, setSearch]
  );
  const handleSelect = React.useCallback(
    (option: ChoiceComboboxOption<TValue>) => {
      if (option.disabled) return;

      const isSelected = selectedValues.has(option.value);
      if (selectionMode === 'single') {
        if (!isSelected) onValuesChange([option.value]);
        handleOpenChange(false);
        return;
      }

      if (isSelected) {
        if (!allowEmpty && selectedValues.size === 1) return;
        onValuesChange(normalizedValues.filter((value) => !Object.is(value, option.value)));
        return;
      }
      if (maxSelected !== undefined && selectedValues.size >= maxSelected) return;
      onValuesChange([...normalizedValues, option.value]);
    },
    [
      allowEmpty,
      handleOpenChange,
      maxSelected,
      normalizedValues,
      onValuesChange,
      selectedValues,
      selectionMode
    ]
  );
  const handleClear = React.useCallback(() => {
    if (!allowEmpty) return;
    onValuesChange([]);
    setSearch('');
    if (selectionMode === 'single') handleOpenChange(false);
  }, [allowEmpty, handleOpenChange, onValuesChange, selectionMode, setSearch]);
  const loadMoreVisible = loadMore?.visible ?? false;
  const loadMoreDisabled = loadMore?.disabled ?? false;
  const loadMoreLoading = loadMore?.isLoading ?? false;
  const loadMoreOnClick = loadMore?.onClick;
  const requestLoadMore = React.useCallback(() => {
    if (!loadMoreVisible || loadMoreDisabled || loadMoreLoading) return;
    loadMoreOnClick?.();
  }, [loadMoreDisabled, loadMoreLoading, loadMoreOnClick, loadMoreVisible]);
  const markUserScrollIntent = React.useCallback(() => {
    hasUserScrollIntentRef.current = true;
  }, []);
  const handleListKeyDownCapture = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (['ArrowDown', 'End', 'PageDown', ' '].includes(event.key)) markUserScrollIntent();
    },
    [markUserScrollIntent]
  );
  const handleListScroll = React.useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      const list = event.currentTarget;
      if (
        !hasUserScrollIntentRef.current ||
        list.clientHeight <= 0 ||
        list.scrollHeight <= list.clientHeight
      ) {
        return;
      }

      const distanceToBottom = list.scrollHeight - list.scrollTop - list.clientHeight;
      if (distanceToBottom > LOAD_MORE_SCROLL_THRESHOLD_PX) return;

      hasUserScrollIntentRef.current = false;
      requestLoadMore();
    },
    [requestLoadMore]
  );

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        {renderTrigger ? (
          renderTrigger(triggerProps)
        ) : (
          <Button
            {...triggerProps}
            data-slot='choice-combobox-trigger'
            variant='outline'
            className={cn(
              'min-w-0 w-full justify-between gap-2 font-normal',
              selectedLabels.length === 0 && 'text-muted-foreground',
              className
            )}
          >
            <span className='min-w-0 flex-1 truncate text-left'>
              {selectedLabels.length > 0 ? selectedLabels.join(',') : placeholder}
            </span>
            <Icons.chevronsUpDown className='size-4 shrink-0 text-muted-foreground' />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent
        className={cn('w-[var(--radix-popover-trigger-width)] p-0', contentClassName)}
        align='start'
        side={contentSide}
        avoidCollisions={avoidCollisions}
        container={portalContainer}
        finalFocus={triggerRef}
        onEscapeKeyDown={onEscapeKeyDown}
        onKeyDown={onKeyDown}
      >
        <Command
          shouldFilter={false}
          onKeyDownCapture={(event) => {
            if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
              setKeyboardNavigation(true);
            }
          }}
          onPointerMoveCapture={() => setKeyboardNavigation(false)}
        >
          {searchMode === 'none' ? null : (
            <CommandInput
              value={search}
              onValueChange={setSearch}
              placeholder={searchPlaceholder}
              disabled={disabled}
            />
          )}
          {header ? (
            <div
              data-slot='choice-combobox-header'
              role='group'
              aria-label='选择操作'
              className='border-b p-2'
              onKeyDown={(event) => {
                // 嵌入控件自行处理按键，保留浮层的 Escape 与 Tab 行为。
                if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation();
              }}
            >
              {header}
            </div>
          ) : null}
          <CommandList
            className='max-h-none overflow-hidden'
            aria-multiselectable={selectionMode === 'multiple' ? true : undefined}
            onKeyDownCapture={handleListKeyDownCapture}
          >
            <div className='flex max-h-[300px] flex-col'>
              <div
                data-slot='choice-combobox-options'
                className='min-h-0 scroll-py-1 overflow-x-hidden overflow-y-auto'
                tabIndex={-1}
                onPointerDownCapture={markUserScrollIntent}
                onScroll={handleListScroll}
                onTouchMoveCapture={markUserScrollIntent}
                onWheelCapture={markUserScrollIntent}
              >
                {filteredOptions.length === 0 ? (
                  // 清除操作也计入 cmdk 条目数，空态须依据真正的候选数量展示。
                  <div data-slot='command-empty' role='status' className='py-6 text-center text-sm'>
                    {isError ? errorText : isLoading ? loadingText : emptyText}
                  </div>
                ) : null}
                {optionGroups.map(([group, groupOptions]) => (
                  <CommandGroup key={group ?? 'ungrouped'} heading={group}>
                    {groupOptions.map((option) => {
                      const isSelected = selectedValues.has(option.value);
                      const isSelectionDisabled =
                        option.disabled ||
                        (selectionMode === 'multiple' &&
                          ((!isSelected &&
                            maxSelected !== undefined &&
                            selectedValues.size >= maxSelected) ||
                            (isSelected && !allowEmpty && selectedValues.size === 1)));

                      return (
                        <ChoiceOption
                          label={option.label}
                          labelContent={option.labelContent}
                          description={option.description}
                          selectionMode={selectionMode}
                          icon={option.icon}
                          count={option.count}
                          keyboardNavigation={keyboardNavigation}
                          className={cn(
                            'grid gap-x-2 gap-y-0.5',
                            selectionMode === 'single'
                              ? 'grid-cols-[minmax(0,1fr)_1rem]'
                              : 'grid-cols-[1rem_minmax(0,1fr)]'
                          )}
                          key={getOptionKey(option.value)}
                          value={`${getOptionKey(option.value)} ${option.label}`}
                          disabled={isSelectionDisabled}
                          aria-selected={isSelected}
                          onSelect={() => handleSelect(option)}
                        >
                          {selectionMode === 'multiple' ? (
                            <span
                              aria-hidden='true'
                              className={cn(
                                'border-primary flex size-4 items-center justify-center rounded-sm border',
                                isSelected
                                  ? 'bg-primary text-primary-foreground'
                                  : 'opacity-50 [&_svg]:invisible'
                              )}
                            >
                              <Icons.check className='size-4 text-primary-foreground' />
                            </span>
                          ) : (
                            <span
                              aria-hidden='true'
                              className={cn(
                                'col-start-2 row-start-1 flex size-4 items-center justify-center',
                                !isSelected && '[&_svg]:invisible'
                              )}
                            >
                              <Icons.check className='size-4 text-current' />
                            </span>
                          )}
                        </ChoiceOption>
                      );
                    })}
                  </CommandGroup>
                ))}
                {loadMoreVisible ? (
                  <div
                    data-slot='choice-combobox-load-more-sentinel'
                    role={loadMoreLoading ? 'status' : undefined}
                    aria-live={loadMoreLoading ? 'polite' : undefined}
                    aria-hidden={loadMoreLoading ? undefined : true}
                    className={cn(
                      'pointer-events-none w-full',
                      loadMoreLoading
                        ? 'flex h-8 items-center justify-center gap-2 text-xs text-muted-foreground'
                        : 'h-px'
                    )}
                  >
                    {loadMoreLoading ? (
                      <>
                        <Spinner aria-hidden='true' />
                        <span>{loadMore?.label ?? loadingText}</span>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {allowEmpty && selectedValues.size > 0 ? (
                <div className='shrink-0'>
                  <CommandSeparator alwaysRender />
                  <CommandGroup>
                    <CommandItem onSelect={handleClear} className='justify-center text-center'>
                      {clearLabel}
                    </CommandItem>
                  </CommandGroup>
                </div>
              ) : null}
            </div>
          </CommandList>
          {isError && filteredOptions.length > 0 ? (
            <div role='alert' className='border-t px-3 py-2 text-sm text-destructive'>
              {errorText}
            </div>
          ) : null}
        </Command>
        {children ? <div className='border-t p-1'>{children}</div> : null}
      </PopoverContent>
    </Popover>
  );
}

export function SingleChoiceCombobox<TValue extends ChoiceComboboxValue = string>({
  value,
  onValueChange,
  ...props
}: SingleChoiceComboboxProps<TValue>) {
  const values = React.useMemo(() => (value == null ? [] : [value]), [value]);
  const handleValuesChange = React.useCallback(
    (nextValues: TValue[]) => onValueChange(nextValues[0] ?? null),
    [onValueChange]
  );

  return (
    <ChoiceCombobox
      {...props}
      values={values}
      selectionMode='single'
      onValuesChange={handleValuesChange}
    />
  );
}

export function MultipleChoiceCombobox<TValue extends ChoiceComboboxValue = string>({
  value,
  maxSelected,
  onValueChange,
  ...props
}: MultipleChoiceComboboxProps<TValue>) {
  return (
    <ChoiceCombobox
      {...props}
      values={value}
      selectionMode='multiple'
      maxSelected={maxSelected}
      onValuesChange={onValueChange}
    />
  );
}
