import { Icons } from '@/components/icons';
import { useState } from 'react';
import { toast } from 'sonner';
import { Spinner } from '@/components/ui/spinner';
import { ButtonGroup } from '@/components/ui/button-group';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table/core/data-table';
import { DataTableToolbar } from '@/components/data-table/toolbar/data-table-toolbar';
import { createDataTableColumnDsl } from '@/components/data-table/columns/data-table-column-factory';
import { useDataTable } from '@/hooks/use-data-table';

const customers = [
  { id: 'C001', name: '星河科技', contact: '陈晓' },
  { id: 'C002', name: '远山设计', contact: '林悦' },
  { id: 'C003', name: '云帆制造', contact: '周宁' }
];
const dsl = createDataTableColumnDsl<(typeof customers)[number]>();
const columns = [
  dsl.field('name', '客户名称', { filter: 'text', size: 'xl' }),
  dsl.field('contact', '联系人')
];
const empty: typeof customers = [];
const states = ['默认', '加载中', '空数据', '失败'] as const;

export default function CustomerList() {
  const [mode, setMode] = useState<(typeof states)[number]>('默认');
  const loading = mode === '加载中';
  const { table } = useDataTable({
    tableId: 'gallery-list',
    rowId: 'id',
    filteringMode: 'client',
    data: mode === '默认' ? customers : empty,
    columns,
    showSelectColumn: false,
    rowActions: [
      {
        label: '查看',
        icon: <Icons.eye className='size-4' />,
        onClick: (row) => void toast.info(row.name + ' · ' + row.contact)
      }
    ]
  });
  return (
    <>
      <div className='mb-4 flex flex-wrap items-center gap-3'>
        <ButtonGroup aria-label='列表状态'>
          {states.map((state) => (
            <Button
              key={state}
              type='button'
              aria-pressed={mode === state}
              size='sm'
              variant={mode === state ? 'default' : 'outline'}
              onClick={() => setMode(state)}
            >
              {state}
            </Button>
          ))}
        </ButtonGroup>
        {loading && (
          <span role='status' className='text-muted-foreground flex items-center gap-2 text-sm'>
            <Spinner aria-hidden='true' />
            正在加载客户列表…
          </span>
        )}
      </div>
      <div className='flex min-h-[var(--table-preview-height,48vh)] min-w-0 flex-col [&_[data-table-resize-overlay-root]]:relative [&_[data-table-resize-overlay-root]]:w-full'>
        <DataTable
          table={table}
          isLoading={loading}
          loadingSkeleton={{ rowCount: customers.length, withPagination: false }}
          showPagination={false}
          getStatusConfig={({ rows, isLoading, hasFilters }) => {
            if (rows.length || isLoading) return;
            if (mode === '失败')
              return {
                type: 'error',
                title: '客户列表加载失败',
                description: '请重新加载客户列表。',
                primaryAction: { label: '重新加载', onClick: () => setMode('默认') }
              };
            return {
              type: 'empty',
              title: hasFilters ? '没有匹配的客户' : '暂无客户',
              description: hasFilters ? '请调整筛选条件。' : '添加客户后可在此查看。'
            };
          }}
        >
          <DataTableToolbar table={table} />
        </DataTable>
      </div>
    </>
  );
}
