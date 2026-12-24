import type { FilterFn } from '@tanstack/react-table';
import { createDataTableColumnDsl } from '@/components/data-table/columns/data-table-column-factory';
import { DataTable } from '@/components/data-table/core/data-table';
import { DataTableToolbar } from '@/components/data-table/toolbar/data-table-toolbar';
import { useDataTable } from '@/hooks/use-data-table';

const customers = [
  { id: 'C001', name: '星河科技', industry: 'software', city: '杭州' },
  { id: 'C002', name: '星河制造', industry: 'manufacturing', city: '苏州' },
  { id: 'C003', name: '远山设计', industry: 'design', city: '杭州' },
  { id: 'C004', name: '云帆科技', industry: 'software', city: '苏州' },
  { id: 'C005', name: '星河设计', industry: 'design', city: '上海' },
  { id: 'C006', name: '云帆制造', industry: 'manufacturing', city: '上海' }
];

type Customer = (typeof customers)[number];
const dsl = createDataTableColumnDsl<Customer>();

// 工具栏多选返回选项值数组，客户所属行业命中任一选项即可。
const matchesIndustry: FilterFn<Customer> = (row, columnId, values: string[]) =>
  values.includes(row.getValue<string>(columnId));

const columns = [
  dsl.field('name', '客户名称', { filter: 'text', size: 'xl' }),
  {
    ...dsl.field('industry', '行业', {
      type: 'enum',
      filter: 'multiSelect',
      filterOptions: [
        { label: '软件', value: 'software' },
        { label: '制造', value: 'manufacturing' },
        { label: '设计', value: 'design' }
      ]
    }),
    filterFn: matchesIndustry
  },
  // 普通字段默认提供表头筛选，无需在工具栏重复声明。
  dsl.field('city', '城市')
];

export default function TableFiltering() {
  const { table } = useDataTable({
    tableId: 'gallery-filtering',
    rowId: 'id',
    data: customers,
    columns,
    filteringMode: 'client',
    showSelectColumn: false
  });

  return (
    <div className='flex min-h-[var(--table-preview-height,48vh)] min-w-0 flex-col [&_[data-table-resize-overlay-root]]:relative [&_[data-table-resize-overlay-root]]:w-full'>
      <DataTable table={table} showPagination={false}>
        <DataTableToolbar table={table} />
      </DataTable>
    </div>
  );
}
