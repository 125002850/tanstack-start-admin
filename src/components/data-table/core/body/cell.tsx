import { flexRender, type Cell, type Row } from '@tanstack/react-table';
import { memo, type CSSProperties, type ReactNode } from 'react';

import { DataTableRowActions } from '@/components/data-table/actions/data-table-row-action';
import { DataTableCellContent } from '@/components/data-table/cells/data-table-cell-content';
import { resolveDataTableColumnDragCellMotion } from '@/components/data-table/dnd/data-table-column-drag-motion';
import { TableCell } from '@/components/ui/table';
import { DataTableRowDetailTrigger } from '@/components/data-table/row-detail/data-table-row-detail-trigger';
import { DataTableTreeCell } from '@/components/data-table/tree/data-table-tree-cell';
import {
  getColumnPinningShadow,
  getColumnPinningShadowOverlayStyle,
  getCommonPinningStyles
} from '@/components/data-table/core/data-table-pinning';
import type {
  DataTableColumnRenderItem,
  DataTableColumnVirtualWindow
} from '@/components/data-table/virtualization/types';

import type { DataTableBodyCellServices } from './types';

const CELL_CLASS_NAME =
  'relative px-[15px] py-0 outline outline-1 outline-offset-[-1px] outline-transparent transition-[outline-color,box-shadow] duration-150 ease-out';

function offsetPinnedCellByOnePixel(offset: CSSProperties['left']): CSSProperties['left'] {
  if (typeof offset === 'number') return offset - 1;
  if (typeof offset !== 'string') return '-1px';
  const pixelValue = Number.parseFloat(offset);
  if (Number.isFinite(pixelValue) && offset.trim().endsWith('px')) {
    return `${pixelValue - 1}px`;
  }
  return `calc(${offset} - 1px)`;
}

function getBodyCellPinningStyles<TData>(cell: Cell<TData, unknown>): CSSProperties {
  const styles = getCommonPinningStyles({ column: cell.column });
  const side = cell.column.getIsPinned();
  if (side === 'left') return { ...styles, left: offsetPinnedCellByOnePixel(styles.left) };
  if (side === 'right') return { ...styles, right: offsetPinnedCellByOnePixel(styles.right) };
  return styles;
}

function CellValue<TData>({
  cell
}: {
  cell: Cell<TData, unknown>;
  tableOptions: DataTableBodyCellServices<TData>['tableOptions'];
}) {
  const rowActions = cell.getContext().table.options.meta?.dataTableRowActions;
  return (
    <DataTableCellContent cell={cell}>
      {cell.column.id === 'actions' && rowActions?.length ? (
        <DataTableRowActions row={cell.row.original} actions={rowActions} />
      ) : (
        flexRender(cell.column.columnDef.cell, cell.getContext())
      )}
    </DataTableCellContent>
  );
}

// options 只作为失效信号；选区/拖拽改变外框时，可继续复用未变化的单元格内容。
const MemoizedCellValue = memo(CellValue) as typeof CellValue;

function PinnedCellSurface<TData>({
  cell,
  children
}: {
  cell: Cell<TData, unknown>;
  children: ReactNode;
}) {
  const pinnedSide = cell.column.getIsPinned();
  if (!pinnedSide) return children;
  const pinningShadow = getColumnPinningShadow({ column: cell.column });
  const shadowEdge = pinningShadow ? (pinnedSide === 'left' ? 'right' : 'left') : undefined;
  const shadowStyle = shadowEdge ? getColumnPinningShadowOverlayStyle(shadowEdge) : undefined;

  return (
    <>
      <div
        aria-hidden='true'
        data-slot='data-table-pinned-cell-base'
        data-pinning-shadow-edge={shadowEdge}
        className='pointer-events-none absolute inset-0'
      />
      {shadowStyle ? (
        <div
          aria-hidden='true'
          data-slot='data-table-pinned-cell-shadow'
          data-pinning-shadow-edge={shadowEdge}
          className='pointer-events-none absolute top-0 bottom-0 z-[1]'
          style={shadowStyle}
        />
      ) : null}
      <div className='relative z-10 w-full'>{children}</div>
    </>
  );
}

function CellFrame<TData>({
  cell,
  services,
  layout = 'flow',
  columnSize,
  measuredWidth,
  leafIndex,
  centerIndex
}: {
  cell: Cell<TData, unknown>;
  services: DataTableBodyCellServices<TData>;
  layout?: ColumnWindowLayout;
  columnSize?: number;
  measuredWidth?: number;
  leafIndex?: number;
  centerIndex?: number;
}) {
  const dragMotion = resolveDataTableColumnDragCellMotion(
    services.columnDragMotionById,
    cell.column.id,
    services.isColumnDragging
  );
  const isTreeColumn =
    cell.getContext().table.options.meta?.dataTableTree?.columnId === cell.column.id;
  const detailMeta = cell.getContext().table.options.meta;
  const isDetailColumn = detailMeta?.dataTableRowDetail?.columnId === cell.column.id;
  const content = <MemoizedCellValue cell={cell} tableOptions={services.tableOptions} />;
  const pinningStyle = getBodyCellPinningStyles(cell);
  const layoutStyle: CSSProperties = {
    ...(layout === 'virtual-row'
      ? {
          display: 'flex',
          alignItems: 'center',
          height: services.measureRowHeight ? 'auto' : '100%',
          width: measuredWidth ?? pinningStyle.width ?? cell.column.getSize()
        }
      : {}),
    ...(columnSize !== undefined ? getColumnWidthStyle(columnSize) : {})
  };
  const value = cell.getValue();

  return (
    <TableCell
      data-column-id={cell.column.id}
      data-column-leaf-index={leafIndex}
      data-column-center-index={
        centerIndex !== undefined && centerIndex >= 0 ? centerIndex : undefined
      }
      data-column-drag-motion={dragMotion ? 'true' : undefined}
      className={CELL_CLASS_NAME}
      {...services.getCellSelectionProps(cell)}
      style={{
        ...pinningStyle,
        ...layoutStyle,
        ...dragMotion?.cellStyle
      }}
    >
      <PinnedCellSurface cell={cell}>
        {isTreeColumn ? (
          <DataTableTreeCell
            row={cell.row}
            label={
              typeof value === 'string' || typeof value === 'number' ? String(value) : cell.row.id
            }
          >
            {content}
          </DataTableTreeCell>
        ) : isDetailColumn ? (
          <DataTableRowDetailTrigger
            row={cell.row}
            instanceId={detailMeta?.dataTableInstanceId ?? ''}
            label={String(value ?? cell.row.id)}
          >
            {content}
          </DataTableRowDetailTrigger>
        ) : (
          content
        )}
      </PinnedCellSurface>
      {services.renderCellServerError(cell)}
      {services.renderCellFillHandle(cell)}
    </TableCell>
  );
}

// 滚动窗口每次都会重建；传入标量尺寸让固定列和重叠列跳过外框重算。
const MemoizedCellFrame = memo(CellFrame) as typeof CellFrame;

export function FlowCell<TData>({
  cell,
  services
}: {
  cell: Cell<TData, unknown>;
  services: DataTableBodyCellServices<TData>;
}) {
  return <MemoizedCellFrame cell={cell} services={services} />;
}

export function VirtualRowCell<TData>({
  cell,
  measuredWidth,
  services
}: {
  cell: Cell<TData, unknown>;
  measuredWidth?: number;
  services: DataTableBodyCellServices<TData>;
}) {
  return (
    <MemoizedCellFrame
      cell={cell}
      services={services}
      layout='virtual-row'
      measuredWidth={measuredWidth}
    />
  );
}

function getColumnWidthStyle(size: number): CSSProperties {
  return { width: size, minWidth: size, maxWidth: size };
}

type ColumnWindowLayout = 'flow' | 'virtual-row';

function ColumnWindowCell<TData>({
  row,
  item,
  layout,
  services
}: {
  row: Row<TData>;
  item: DataTableColumnRenderItem<TData>;
  layout: ColumnWindowLayout;
  services: DataTableBodyCellServices<TData>;
}) {
  const cell = row.getVisibleCells()[item.leafIndex] as Cell<TData, unknown> | undefined;
  if (!cell) return null;
  return (
    <MemoizedCellFrame
      cell={cell}
      services={services}
      leafIndex={item.leafIndex}
      centerIndex={item.centerIndex}
      layout={layout}
      columnSize={item.size}
    />
  );
}

function ColumnWindowSpacer({
  side,
  size,
  layout
}: {
  side: 'left' | 'right';
  size: number;
  layout: ColumnWindowLayout;
}) {
  if (size <= 0) return null;
  return (
    <TableCell
      aria-hidden='true'
      data-column-virtual-spacer={side}
      style={{
        ...getColumnWidthStyle(size),
        ...(layout === 'virtual-row'
          ? { display: 'flex', alignItems: 'center', height: '100%' }
          : {})
      }}
    />
  );
}

type ColumnWindowCellsProps<TData> = {
  row: Row<TData>;
  window: DataTableColumnVirtualWindow<TData>;
  services: DataTableBodyCellServices<TData>;
};

function ColumnWindowCells<TData>({
  row,
  window,
  layout,
  services
}: ColumnWindowCellsProps<TData> & {
  layout: ColumnWindowLayout;
}) {
  const renderItem = (item: DataTableColumnRenderItem<TData>) => (
    <ColumnWindowCell
      key={item.columnId}
      row={row}
      item={item}
      layout={layout}
      services={services}
    />
  );
  return (
    <>
      {window.leftItems.map(renderItem)}
      <ColumnWindowSpacer side='left' size={window.virtualPaddingLeft} layout={layout} />
      {window.items.map(renderItem)}
      <ColumnWindowSpacer side='right' size={window.virtualPaddingRight} layout={layout} />
      {window.rightItems.map(renderItem)}
    </>
  );
}

export function FlowColumnWindowCells<TData>(props: ColumnWindowCellsProps<TData>) {
  return <ColumnWindowCells {...props} layout='flow' />;
}

export function VirtualRowColumnWindowCells<TData>(props: ColumnWindowCellsProps<TData>) {
  return <ColumnWindowCells {...props} layout='virtual-row' />;
}
