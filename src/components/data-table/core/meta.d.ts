import type {
  DataTableAdvancedSearchConfig,
  DataTableAdvancedSearchRuntime
} from '../advanced-search/types';
import type { DataTableDslCondition } from '@/hooks/use-data-table/dsl';
import type { Column, PaginationState, RowData } from '@tanstack/react-table';
import type { FC, SVGProps } from 'react';

import type { DataTableRowAction } from '../actions/types';
import type { DataTableColumnOrderMeta } from './types';
import type { DataTableRowDetailConfig } from '../row-detail/types';
import type { DataTableTreeConfig } from '../tree/types';
import type {
  DataTableEditableChoiceColumnMeta,
  DataTableEditableColumnMeta,
  DataTableEditingRuntime
} from '../editing/types';
import type {
  DataTableDslFilterNodeType,
  DataTableDslOperator,
  DataTableEmptyFilterOption,
  DataTableFilterOptions,
  DataTableRemoteFilterOptions,
  DataTableLocalFilteringRuntime,
  DataTableLocalFilterMeta,
  FilterVariant
} from '../filters/types';

declare module '@tanstack/react-table' {
  // biome-ignore lint/correctness/noUnusedVariables: Interface type parameters required by @tanstack/react-table
  interface ColumnMeta<TData extends RowData, TValue> {
    label?: string;
    advancedSearch?: DataTableAdvancedSearchConfig;
    placeholder?: string;
    variant?: FilterVariant;
    /** 日期区间可选的最大自然日数，含首尾两天。 */
    maxRangeDays?: number;
    localFilter?: DataTableLocalFilterMeta<TData>;
    query?: {
      operator?: DataTableDslOperator;
      filterNodeType?: DataTableDslFilterNodeType;
      filterField?: string;
      sortField?: string;
      serializeFilter?: (value: unknown, column: Column<TData, TValue>) => unknown;
      emptyFilterCondition?: DataTableDslCondition;
      /** 将复合业务筛选转换为完整条件节点；返回 undefined 表示清空。 */
      buildFilterCondition?: (value: unknown) => DataTableDslCondition | undefined;
    };
    options?: DataTableFilterOptions;
    emptyOption?: DataTableEmptyFilterOption;
    remoteFilter?: DataTableRemoteFilterOptions;
    editableCell?: DataTableEditableColumnMeta<TData>;
    editableChoice?: DataTableEditableChoiceColumnMeta<TData>;
    range?: [number, number];
    unit?: string;
    icon?: FC<SVGProps<SVGSVGElement>>;
    pinningShadow?: Partial<Record<'left' | 'right', string>>;
    cellOwnsTooltip?: boolean;
    copyValue?: (value: TValue, row: TData) => unknown;
    columnMenuVisible?: boolean;
    columnPanelVisible?: boolean;
    columnPanelReorder?: boolean;
  }

  // biome-ignore lint/correctness/noUnusedVariables: Interface type parameters required by @tanstack/react-table
  interface TableMeta<TData extends RowData> {
    rowNumberDisplayMode?: 'static' | 'original';
    rowNumberPagination?: PaginationState;
    dataTableColumnOrder?: DataTableColumnOrderMeta;
    enableZebraStriping?: boolean;
    dataTableId?: string;
    dataTableAdvancedSearch?: DataTableAdvancedSearchRuntime;
    dataTableTree?: DataTableTreeConfig;
    dataTableRowDetail?: DataTableRowDetailConfig<TData>;
    dataTableInstanceId?: string;
    dataTableEditing?: DataTableEditingRuntime<TData>;
    dataTableLocalFiltering?: DataTableLocalFilteringRuntime;
    dataTableRowActions?: DataTableRowAction<TData>[];
  }
}
