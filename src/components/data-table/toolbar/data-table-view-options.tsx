import { OverflowTooltip } from '@/components/ui/overflow-tooltip';
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragStartEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import { restrictToFirstScrollableAncestor } from '@dnd-kit/modifiers';
import { rectSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Column, Table } from '@tanstack/react-table';
import { Icons } from '@/components/icons';

import { Button } from '@/components/ui/button';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { getDataTableColumnLabel } from '@/components/data-table/columns/data-table-column-label';
import { moveDataTableColumnOrder } from '@/lib/data-table/state-persistence';
import { cn } from '@/lib/utils';
import * as React from 'react';

/**
 * DataTable 列显示/排序面板。
 *
 * 字段按面板可用高度自上而下排满一列，排不下再换到右侧下一列。
 * 列宽按列项文字撑开，列名完整展示；面板宽度跟随内容，不超过视口可用宽度。
 * 固定列和不允许重排的列只显示显隐状态。
 * 搜索不筛选列表，只高亮匹配列并滚动定位到首个匹配项。
 * 拖拽中仅被拖项跟随指针、落点高亮，其他项保持原位；松手后才更新 table.setColumnOrder。
 * 持久化由 useTableState 负责。
 */
export interface DataTableViewOptionsLabels {
  toggleColumnsAriaLabel?: string;
  buttonText?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  resetOrderText?: string;
}

/** 面板宽度只由列项撑开，不保留额外最小宽度，并限制在视口可用宽度内。 */
const PANEL_WIDTH_CLASS = 'w-max max-w-[min(92vw,var(--radix-popover-content-available-width))]';
/**
 * 用 Radix 碰撞剩余高度限高，保证整面板落在可视区域内。
 * 滚动必须落在 CommandList 自身：cmdk 会用 list-sizer 包住子节点，
 * 内层再套 overflow 不会出现滚动条，底部操作也会被裁切。
 */
const PANEL_LAYOUT_CLASS =
  'flex w-full min-w-0 max-h-[min(40rem,var(--radix-popover-content-available-height))] flex-col overflow-hidden';
/** 覆盖 CommandList 默认 max-h-[300px]，改由面板 available-height 约束。超出视口宽度时才横向滚动。 */
const COMMAND_LIST_CLASS = 'max-h-none min-h-0 min-w-0 flex-1 overflow-x-auto overflow-y-auto';
/** 先纵向排满再换列。列宽按该列最长列名撑开，不截断文字。 */
const COLUMN_LIST_CLASS = 'grid w-max grid-flow-col auto-cols-max gap-0.5';
const COLUMN_OPTION_LABEL_CLASS = 'whitespace-nowrap';
const COLUMN_ORDER_MODIFIERS = [restrictToFirstScrollableAncestor];

/**
 * 一列能排下的行数。高度按「行高 + 行距」向下取整，保证换列前不会高出面板。
 * 测不到高度时退回单列，避免 jsdom 或首帧把选项排成横行。
 */
export function resolveColumnFlowRowCount({
  availableListHeight,
  itemHeight,
  rowGap,
  itemCount
}: {
  availableListHeight: number;
  itemHeight: number;
  rowGap: number;
  itemCount: number;
}) {
  if (itemCount <= 1) {
    return Math.max(itemCount, 0);
  }

  if (!(itemHeight > 0) || !(availableListHeight > 0)) {
    return itemCount;
  }

  const gap = rowGap > 0 ? rowGap : 0;
  const rows = Math.floor((availableListHeight + gap) / (itemHeight + gap));
  return Math.min(itemCount, Math.max(1, rows));
}

function readCssPx(value: string | undefined) {
  const parsed = Number.parseFloat(value ?? '');
  return Number.isFinite(parsed) ? parsed : 0;
}

function ColumnFlowList({
  itemCount,
  showNoMatchHint,
  children
}: {
  itemCount: number;
  showNoMatchHint: boolean;
  children: React.ReactNode;
}) {
  const columnListRef = React.useRef<HTMLDivElement>(null);
  const [columnFlowRowCount, setColumnFlowRowCount] = React.useState(itemCount);

  React.useLayoutEffect(() => {
    const list = columnListRef.current;
    if (!list || itemCount === 0) {
      return;
    }

    let cancelled = false;
    const measure = () => {
      if (cancelled || !columnListRef.current) {
        return;
      }

      const next = measureColumnFlowRowCount(columnListRef.current, itemCount);
      setColumnFlowRowCount((current) => (current === next ? current : next));
    };

    measure();
    // Radix 在父级 layout effect 才写入可用高度，微任务里再量一次才能在首帧前换列。
    queueMicrotask(measure);

    const content = list.closest<HTMLElement>('[data-table-view-options-content]');
    const resizeObserver = new ResizeObserver(measure);
    if (content) {
      resizeObserver.observe(content);
    }
    const mutationObserver = new MutationObserver(measure);
    if (content) {
      mutationObserver.observe(content, { attributes: true, attributeFilter: ['style'] });
    }
    window.addEventListener('resize', measure);

    return () => {
      cancelled = true;
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [itemCount, showNoMatchHint]);

  return (
    <div
      ref={columnListRef}
      data-slot='data-table-view-options-column-list'
      data-layout='columns'
      data-column-flow-rows={columnFlowRowCount}
      className={COLUMN_LIST_CLASS}
      style={{ gridTemplateRows: `repeat(${Math.max(columnFlowRowCount, 1)}, auto)` }}
    >
      {children}
    </div>
  );
}

function measureColumnFlowRowCount(columnList: HTMLElement, itemCount: number) {
  const panel = columnList.closest<HTMLElement>('[data-slot="data-table-view-options-panel"]');
  const panelMaxHeight = readCssPx(panel ? getComputedStyle(panel).maxHeight : '');
  const search = panel?.querySelector<HTMLElement>('[data-slot="data-table-view-options-search"]');
  const hint = panel?.querySelector<HTMLElement>('[data-slot="data-table-view-options-no-match"]');
  const footer = panel?.querySelector<HTMLElement>('[data-slot="data-table-view-options-footer"]');
  const group = columnList.closest<HTMLElement>('[data-slot="command-group"]');
  const groupStyle = group ? getComputedStyle(group) : null;
  const chrome =
    (search?.offsetHeight ?? 0) +
    (hint?.offsetHeight ?? 0) +
    (footer?.offsetHeight ?? 0) +
    readCssPx(groupStyle?.paddingTop) +
    readCssPx(groupStyle?.paddingBottom);
  const item = columnList.querySelector<HTMLElement>('[data-column-id]');

  return resolveColumnFlowRowCount({
    availableListHeight: panelMaxHeight - chrome,
    itemHeight: item?.offsetHeight ?? 0,
    rowGap: readCssPx(getComputedStyle(columnList).rowGap),
    itemCount
  });
}

interface DataTableViewOptionsProps<TData> {
  table: Table<TData>;
  labels?: DataTableViewOptionsLabels;
  iconOnly?: boolean;
  className?: string;
}

interface DataTableViewOptionItemProps<TData> {
  column: Column<TData>;
  table: Table<TData>;
  draggable?: boolean;
  isColumnOrderDragSuppressed?: () => boolean;
  searchMatched?: boolean;
  searchDimmed?: boolean;
}

const COLUMN_ORDER_MOUSE_DISTANCE_PX = 4;
const COLUMN_ORDER_TOUCH_DELAY_MS = 150;
const COLUMN_ORDER_TOUCH_TOLERANCE_PX = 8;
const SEARCH_MATCH_ITEM_CLASS =
  'bg-primary/15 text-primary data-[selected=true]:bg-primary/20 data-[selected=true]:text-primary';
const SEARCH_DIMMED_ITEM_CLASS = 'opacity-45';

function toggleColumnVisibility<TData>(column: Column<TData>) {
  column.toggleVisibility(!column.getIsVisible());
}

/** 搜索按列标题或列 id 做不区分大小写的包含匹配；query 须已 trim + toLowerCase。 */
function matchesColumnSearch(label: string, columnId: string, normalizedQuery: string) {
  if (!normalizedQuery) {
    return false;
  }

  return (
    label.toLowerCase().includes(normalizedQuery) ||
    columnId.toLowerCase().includes(normalizedQuery)
  );
}

/** columnPanelVisible=false 的列不进入显示列面板。 */
function isColumnPanelVisible<TData>(column: Column<TData>) {
  return column.getCanHide() && column.columnDef.meta?.columnPanelVisible !== false;
}

/** 只有面板可见且未显式禁止重排的列才允许拖拽。 */
function canReorderInColumnPanel<TData>(column: Column<TData>) {
  return isColumnPanelVisible(column) && column.columnDef.meta?.columnPanelReorder !== false;
}

/**
 * 处理 CommandItem 的显隐切换。
 *
 * Radix/cmdk 的 onSelect 和 pointer 事件会在拖拽后交错触发，这里用 ignore/suppress
 * 两套短生命周期标记，避免“拖动列顺序”被误判成“切换列显隐”。
 */
function useColumnVisibilityToggle<TData>(
  column: Column<TData>,
  isColumnOrderDragSuppressed?: () => boolean
) {
  const ignoreNextSelectRef = React.useRef(false);
  const ignoreNextSelectTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (ignoreNextSelectTimerRef.current) {
        clearTimeout(ignoreNextSelectTimerRef.current);
      }
    };
  }, []);

  const clearIgnoredSelect = React.useCallback(() => {
    if (ignoreNextSelectTimerRef.current) {
      clearTimeout(ignoreNextSelectTimerRef.current);
    }

    ignoreNextSelectTimerRef.current = null;
    ignoreNextSelectRef.current = false;
  }, []);

  const toggleVisibility = React.useCallback(() => {
    toggleColumnVisibility(column);
  }, [column]);

  const handlePointerUpCapture = React.useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (isColumnOrderDragSuppressed?.()) {
        // 当前 pointerUp 来自拖拽释放，吞掉即将到来的 select。
        event.preventDefault();
        event.stopPropagation();
        ignoreNextSelectRef.current = true;
        ignoreNextSelectTimerRef.current = setTimeout(() => {
          clearIgnoredSelect();
        }, 0);
        return;
      }

      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-slot="data-table-view-option-drag-handle"]')) {
        // 单独点击拖拽手柄不切换显隐。
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      ignoreNextSelectRef.current = true;
      toggleVisibility();

      ignoreNextSelectTimerRef.current = setTimeout(() => {
        clearIgnoredSelect();
      }, 0);
    },
    [clearIgnoredSelect, isColumnOrderDragSuppressed, toggleVisibility]
  );

  const handleSelect = React.useCallback(() => {
    if (isColumnOrderDragSuppressed?.()) {
      clearIgnoredSelect();
      return;
    }

    if (ignoreNextSelectRef.current) {
      clearIgnoredSelect();
      return;
    }

    toggleVisibility();
  }, [clearIgnoredSelect, isColumnOrderDragSuppressed, toggleVisibility]);

  return { handlePointerUpCapture, handleSelect };
}

function DataTableViewOptionItem<TData>({
  column,
  table,
  draggable = false,
  isColumnOrderDragSuppressed,
  searchMatched = false,
  searchDimmed = false
}: DataTableViewOptionItemProps<TData>) {
  const label = getDataTableColumnLabel(column, table);

  // 根据是否允许拖拽选择 Sortable 或 Static 版本，二者共享显隐切换 hook。
  if (draggable) {
    return (
      <SortableDataTableViewOptionItem
        column={column}
        table={table}
        label={label}
        isColumnOrderDragSuppressed={isColumnOrderDragSuppressed}
        searchMatched={searchMatched}
        searchDimmed={searchDimmed}
      />
    );
  }

  return (
    <StaticDataTableViewOptionItem
      column={column}
      table={table}
      label={label}
      isColumnOrderDragSuppressed={isColumnOrderDragSuppressed}
      searchMatched={searchMatched}
      searchDimmed={searchDimmed}
    />
  );
}

function StaticDataTableViewOptionItem<TData>({
  column,
  label,
  isColumnOrderDragSuppressed,
  searchMatched = false,
  searchDimmed = false
}: DataTableViewOptionItemProps<TData> & { label: string }) {
  const { handlePointerUpCapture, handleSelect } = useColumnVisibilityToggle(
    column,
    isColumnOrderDragSuppressed
  );

  return (
    <OverflowTooltip content={label}>
      <div data-slot='data-table-view-option-item' data-column-id={column.id}>
        <CommandItem
          value={column.id}
          disabled={searchDimmed}
          data-search-match={searchMatched ? 'true' : undefined}
          data-search-dimmed={searchDimmed ? 'true' : undefined}
          className={cn(
            searchMatched && SEARCH_MATCH_ITEM_CLASS,
            searchDimmed && SEARCH_DIMMED_ITEM_CLASS
          )}
          onPointerUpCapture={searchDimmed ? undefined : handlePointerUpCapture}
          onSelect={handleSelect}
        >
          <span aria-hidden='true' className='size-5 shrink-0' />
          <span data-overflow-tooltip-text className={COLUMN_OPTION_LABEL_CLASS}>
            {label}
          </span>
          <Icons.check
            className={cn(
              'ml-auto size-4 shrink-0 text-primary',
              column.getIsVisible() ? 'opacity-100' : 'opacity-0'
            )}
          />
        </CommandItem>
      </div>
    </OverflowTooltip>
  );
}

function SortableDataTableViewOptionItem<TData>({
  column,
  label,
  isColumnOrderDragSuppressed,
  searchMatched = false,
  searchDimmed = false
}: DataTableViewOptionItemProps<TData> & { label: string }) {
  const { handlePointerUpCapture, handleSelect } = useColumnVisibilityToggle(
    column,
    isColumnOrderDragSuppressed
  );
  const {
    attributes,
    listeners,
    setActivatorNodeRef,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver
  } = useSortable({
    id: column.id,
    // 列表顺序只在 drop 后由 setColumnOrder 提交，拖拽过程不做布局动画换位。
    animateLayoutChanges: () => false
  });

  // 仅被拖项跟随指针；忽略 strategy 给其他项的位移，避免拖动时整列实时换位。
  const style = React.useMemo<React.CSSProperties>(
    () => ({
      opacity: isDragging ? 0.6 : undefined,
      transform: isDragging ? CSS.Translate.toString(transform) : undefined,
      transition: isDragging ? transition : undefined,
      zIndex: isDragging ? 1 : undefined
    }),
    [isDragging, transform, transition]
  );

  return (
    <OverflowTooltip content={label} disabled={isDragging}>
      <div
        ref={setNodeRef}
        style={style}
        data-slot='data-table-view-option-sortable'
        data-column-id={column.id}
        data-drop-target={isOver && !isDragging ? 'true' : undefined}
      >
        <CommandItem
          value={column.id}
          disabled={searchDimmed}
          data-search-match={searchMatched ? 'true' : undefined}
          data-search-dimmed={searchDimmed ? 'true' : undefined}
          className={cn(
            'group/view-option',
            searchMatched && SEARCH_MATCH_ITEM_CLASS,
            searchDimmed && SEARCH_DIMMED_ITEM_CLASS,
            isOver && !isDragging && 'bg-accent/60 ring-ring ring-1'
          )}
          onPointerUpCapture={searchDimmed ? undefined : handlePointerUpCapture}
          onSelect={handleSelect}
        >
          <button
            ref={setActivatorNodeRef}
            type='button'
            aria-label={`拖拽调整 ${label} 列顺序`}
            data-slot='data-table-view-option-drag-handle'
            className='text-muted-foreground hover:text-foreground focus-visible:ring-ring flex size-5 shrink-0 cursor-grab items-center justify-center rounded-sm opacity-0 transition-opacity group-hover/view-option:opacity-100 group-focus-within/view-option:opacity-100 focus-visible:opacity-100 focus-visible:ring-1 focus-visible:outline-none active:cursor-grabbing'
            {...attributes}
            {...listeners}
            disabled={searchDimmed}
            onPointerUp={(event) => {
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
          >
            <Icons.gripVertical />
          </button>
          <span data-overflow-tooltip-text className={COLUMN_OPTION_LABEL_CLASS}>
            {label}
          </span>
          <Icons.check
            className={cn(
              'ml-auto size-4 shrink-0 text-primary',
              column.getIsVisible() ? 'opacity-100' : 'opacity-0'
            )}
          />
        </CommandItem>
      </div>
    </OverflowTooltip>
  );
}

export function DataTableViewOptions<TData>({
  table,
  labels,
  iconOnly = false,
  className
}: DataTableViewOptionsProps<TData>) {
  // 拖拽期间用于通知 useColumnVisibilityToggle 不要处理紧随其后的 select。
  const columnDragSuppressedRef = React.useRef(false);
  const columnDragSuppressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const columns = [
    ...table.getLeftLeafColumns(),
    ...table.getCenterLeafColumns(),
    ...table.getRightLeafColumns()
  ].filter((column) => typeof column.accessorFn !== 'undefined' && isColumnPanelVisible(column));
  // 只允许中间区域可重排列在面板中排序；固定列顺序由 pinning 规则决定。
  const draggableColumnIds = table
    .getCenterLeafColumns()
    .filter((column) => typeof column.accessorFn !== 'undefined' && canReorderInColumnPanel(column))
    .map((column) => column.id);
  const sortableColumnIds = draggableColumnIds.length > 1 ? draggableColumnIds : [];
  const sortableColumnIdSet = new Set(sortableColumnIds);
  const normalizedSearchQuery = searchQuery.trim().toLowerCase();
  const hasSearchQuery = normalizedSearchQuery.length > 0;
  const matchedColumnIdSet = new Set<string>();
  for (const column of hasSearchQuery ? columns : []) {
    const label = getDataTableColumnLabel(column, table);
    if (!matchesColumnSearch(label, column.id, normalizedSearchQuery)) {
      continue;
    }

    matchedColumnIdSet.add(column.id);
  }
  const listRef = React.useRef<HTMLDivElement>(null);
  const firstMatch = matchedColumnIdSet.values().next().value;
  React.useLayoutEffect(() => {
    if (!firstMatch) return;
    // 等 cmdk 完成本轮键盘选中项同步，避免它将列表滚回上一个选中项。
    queueMicrotask(() => {
      listRef.current?.querySelector('[data-search-match]')?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest'
      });
    });
  }, [firstMatch]);
  const showNoMatchHint = hasSearchQuery && matchedColumnIdSet.size === 0;
  const columnOrderSensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: COLUMN_ORDER_MOUSE_DISTANCE_PX
      }
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: COLUMN_ORDER_TOUCH_DELAY_MS,
        tolerance: COLUMN_ORDER_TOUCH_TOLERANCE_PX
      }
    })
  );
  React.useEffect(() => {
    return () => {
      if (columnDragSuppressTimerRef.current) {
        clearTimeout(columnDragSuppressTimerRef.current);
      }
    };
  }, []);
  const isColumnOrderDragSuppressed = React.useCallback(() => columnDragSuppressedRef.current, []);
  const clearColumnOrderDragSuppressed = React.useCallback(() => {
    if (columnDragSuppressTimerRef.current) {
      clearTimeout(columnDragSuppressTimerRef.current);
    }

    columnDragSuppressTimerRef.current = setTimeout(() => {
      // 延后一轮事件循环再清除，覆盖 dnd-kit 释放后的合成 select。
      columnDragSuppressedRef.current = false;
      columnDragSuppressTimerRef.current = null;
    }, 0);
  }, []);
  const handleColumnDragStart = (event: DragStartEvent) => {
    if (sortableColumnIdSet.has(String(event.active.id))) {
      columnDragSuppressedRef.current = true;
    }
  };
  const handleColumnDragEnd = (event: DragEndEvent) => {
    const activeId = String(event.active.id);
    const overId = event.over ? String(event.over.id) : null;

    clearColumnOrderDragSuppressed();

    if (
      !overId ||
      activeId === overId ||
      !sortableColumnIdSet.has(activeId) ||
      !sortableColumnIdSet.has(overId)
    ) {
      return;
    }

    table.setColumnOrder(
      // moveDataTableColumnOrder 保持其他列相对顺序，只移动被拖拽列。
      moveDataTableColumnOrder(
        table.getAllLeafColumns().map((column) => column.id),
        activeId,
        overId
      )
    );
  };
  const handleColumnDragCancel = () => {
    clearColumnOrderDragSuppressed();
  };
  const columnOrderMeta = table.options.meta?.dataTableColumnOrder;

  if (columns.length === 0) {
    return null;
  }

  return (
    <Popover
      onOpenChange={(open) => {
        if (!open) {
          setSearchQuery('');
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          aria-label={labels?.toggleColumnsAriaLabel ?? '切换表格列显示'}
          variant='outline'
          size='sm'
          className={cn('h-8 shrink-0', iconOnly ? 'w-8 p-0' : 'gap-2 px-3', className)}
        >
          <Icons.adjustments />
          {!iconOnly && (
            <>
              {labels?.buttonText ?? '显示列'}
              <Icons.chevronsUpDown className='ml-auto size-4 opacity-50' />
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='end'
        side='bottom'
        sideOffset={6}
        collisionPadding={16}
        className={cn('p-0', PANEL_WIDTH_CLASS)}
        data-table-view-options-content=''
      >
        <div className={PANEL_LAYOUT_CLASS} data-slot='data-table-view-options-panel'>
          <Command
            shouldFilter={false}
            className='h-auto max-h-full min-h-0 min-w-0 flex-1 overflow-hidden'
          >
            <div data-slot='data-table-view-options-search' className='shrink-0'>
              <CommandInput
                size={1}
                value={searchQuery}
                placeholder={labels?.searchPlaceholder ?? '搜索列...'}
                className='min-w-0'
                onValueChange={setSearchQuery}
              />
            </div>
            {showNoMatchHint ? (
              <p
                role='status'
                data-slot='data-table-view-options-no-match'
                className='text-muted-foreground shrink-0 border-b px-3 py-2 text-xs'
              >
                {labels?.emptyMessage ?? '未匹配到列'}
              </p>
            ) : null}
            <CommandList ref={listRef} className={COMMAND_LIST_CLASS}>
              <CommandGroup className='overflow-visible'>
                <DndContext
                  sensors={columnOrderSensors}
                  collisionDetection={closestCenter}
                  modifiers={COLUMN_ORDER_MODIFIERS}
                  onDragStart={handleColumnDragStart}
                  onDragEnd={handleColumnDragEnd}
                  onDragCancel={handleColumnDragCancel}
                >
                  <SortableContext items={sortableColumnIds} strategy={rectSortingStrategy}>
                    <ColumnFlowList itemCount={columns.length} showNoMatchHint={showNoMatchHint}>
                      {columns.map((column) => {
                        const searchMatched = matchedColumnIdSet.has(column.id);

                        return (
                          <DataTableViewOptionItem
                            key={column.id}
                            column={column}
                            table={table}
                            draggable={sortableColumnIdSet.has(column.id)}
                            isColumnOrderDragSuppressed={isColumnOrderDragSuppressed}
                            searchMatched={searchMatched}
                            searchDimmed={hasSearchQuery && !searchMatched}
                          />
                        );
                      })}
                    </ColumnFlowList>
                  </SortableContext>
                </DndContext>
              </CommandGroup>
            </CommandList>
            {columnOrderMeta ? (
              <div className='shrink-0 border-t' data-slot='data-table-view-options-footer'>
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  className='h-8 w-full justify-start gap-2 rounded-none px-2 text-sm font-normal'
                  disabled={!columnOrderMeta.hasCustomOrder}
                  onClick={() => {
                    columnOrderMeta.reset();
                  }}
                >
                  <Icons.rotateClockwise className='size-4' />
                  <span>{labels?.resetOrderText ?? '重置顺序'}</span>
                </Button>
              </div>
            ) : null}
          </Command>
        </div>
      </PopoverContent>
    </Popover>
  );
}
