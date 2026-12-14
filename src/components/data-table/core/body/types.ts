import type { Cell, Row, Table as TanstackTable } from '@tanstack/react-table';
import type { MouseEvent, KeyboardEvent, ReactNode, RefObject } from 'react';

import type { DataTableColumnDragMotionMap } from '@/components/data-table/dnd/data-table-column-drag-motion';
import type { DataTableStatusConfig } from '@/components/data-table/feedback/data-table-status';
import type {
  DataTableColumnVirtualWindow,
  DataTableResolvedVirtualizationOptions
} from '@/components/data-table/virtualization/types';
import type { DataTableCellSelectionProps } from '@/components/data-table/selection/types';

export interface DataTableBodyProps<TData> {
  table: TanstackTable<TData>;
  enableZebraStriping: boolean;
  emptyMessage: ReactNode;
  status?: DataTableStatusConfig;
  selectionSummaryContainer?: HTMLDivElement | null;
  virtualization?: DataTableResolvedVirtualizationOptions;
  columnVirtualWindow?: DataTableColumnVirtualWindow<TData>;
  scrollToColumn?: (columnId: string) => void;
  columnDragMotionById: DataTableColumnDragMotionMap;
  isColumnDragging: boolean;
  useTransformFreeVirtualRows?: boolean;
  scrollViewportRef: RefObject<HTMLDivElement | null>;
  scrollViewport: HTMLDivElement | null;
  headerRowRef: RefObject<HTMLTableRowElement | null>;
  onRowClick?: (rowKey: string) => void;
  expandedRowKey?: string | null;
  getExpandRowKey?: (row: TData) => string | null;
}

export type DataTableBodyCellServices<TData> = {
  // TanStack 的 table/cell 引用会复用，options 快照用于使数据和状态变化穿透 memo。
  tableOptions: TanstackTable<TData>['options'];
  treeEnabled?: boolean;
  measureRowHeight?: boolean;
  columnDragMotionById: DataTableColumnDragMotionMap;
  isColumnDragging: boolean;
  getCellSelectionProps: (cell: Cell<TData, unknown>) => DataTableCellSelectionProps;
  renderCellServerError: (cell: Cell<TData, unknown>) => ReactNode;
  renderCellFillHandle: (cell: Cell<TData, unknown>) => ReactNode;
};

export type DataTableBodyRowInteraction<TData> = {
  className: string;
  getTabIndex: (row: Row<TData>) => number | undefined;
  handleClick: (event: MouseEvent<HTMLTableRowElement>, row: Row<TData>) => void;
  handleKeyDown: (event: KeyboardEvent<HTMLTableRowElement>, row: Row<TData>) => void;
  isExpanded: (row: Row<TData>) => boolean;
  shouldIgnoreTarget: (target: EventTarget | null, currentTarget: HTMLElement) => boolean;
};

export type DataTableBodyRowsProps<TData> = Pick<
  DataTableBodyProps<TData>,
  | 'table'
  | 'enableZebraStriping'
  | 'virtualization'
  | 'columnVirtualWindow'
  | 'scrollToColumn'
  | 'useTransformFreeVirtualRows'
  | 'scrollViewport'
  | 'headerRowRef'
> & {
  rows: Row<TData>[];
  cellServices: DataTableBodyCellServices<TData>;
  rowInteraction: DataTableBodyRowInteraction<TData>;
};

export type DataTableVirtualBodyRowProps<TData> = {
  row: Row<TData>;
  index: number;
  start: number;
  size: number;
  measureRow?: (element: HTMLTableRowElement | null) => void;
  enableZebraStriping: boolean;
  useTransformFreeRows: boolean;
  columnVirtualWindow?: DataTableColumnVirtualWindow<TData>;
  getHeaderWidth: (columnId: string) => number | undefined;
  cellServices: DataTableBodyCellServices<TData>;
  rowInteraction: DataTableBodyRowInteraction<TData>;
};
