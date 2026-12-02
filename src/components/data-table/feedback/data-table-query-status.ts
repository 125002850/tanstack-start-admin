import type { DataTableStatusConfig, DataTableStatusFactory } from './data-table-status';

type StatusText = Pick<DataTableStatusConfig, 'title' | 'description'>;

export function createDataTableQueryStatus(
  queryError: unknown,
  messages: {
    errorTitle: string;
    empty: StatusText;
    filteredEmpty: StatusText;
  }
): DataTableStatusFactory {
  return ({ rows, hasFilters, isLoading }) => {
    if (queryError) {
      return { type: 'error', title: messages.errorTitle, description: '请稍后刷新重试。' };
    }
    if (rows.length > 0 || isLoading) return undefined;
    return { type: 'empty', ...(hasFilters ? messages.filteredEmpty : messages.empty) };
  };
}
