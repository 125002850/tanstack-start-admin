import { DataTable } from '@/components/data-table/core/data-table';
import { DataTableToolbar } from '@/components/data-table/toolbar/data-table-toolbar';
import { createDataTableColumnDsl } from '@/components/data-table/columns/data-table-column-factory';
import { useDataTable } from '@/hooks/use-data-table';
const rows = [
  { id: 'SO-1024', customer: '星河科技', status: '待发货', detail: '显示器 × 10，键盘 × 20' },
  { id: 'SO-1025', customer: '远山设计', status: '已签收', detail: '绘图板 × 3' },
  { id: 'SO-1026', customer: '云帆制造', status: '运输中', detail: '工作站 × 2，显示器 × 4' }
];
const dsl = createDataTableColumnDsl<(typeof rows)[number]>();
const columns = [
  dsl.field('id', '订单编号'),
  dsl.field('customer', '客户名称', { filter: 'text' }),
  dsl.field('status', '状态')
];
export default function OrderTable() {
  const { table } = useDataTable({
    tableId: 'gallery-orders',
    rowId: 'id',
    filteringMode: 'client',
    data: rows,
    columns,
    rowDetail: {
      columnId: 'id',
      render: ({ row }) => (
        <div className='bg-muted/40 px-10 py-4 text-sm'>商品明细　{row.original.detail}</div>
      )
    }
  });
  return (
    <div className='flex min-h-[var(--table-preview-height,48vh)] min-w-0 flex-col [&_[data-table-resize-overlay-root]]:relative [&_[data-table-resize-overlay-root]]:w-full'>
      <DataTable table={table} showPagination={false}>
        <DataTableToolbar table={table} />
      </DataTable>
    </div>
  );
}
