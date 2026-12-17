import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ObjectPicker, type ObjectPickerTableContext } from '@/components/object-picker';
import { DataTable } from '@/components/data-table/core/data-table';
import { DataTableToolbar } from '@/components/data-table/toolbar/data-table-toolbar';
import { createDataTableColumnDsl } from '@/components/data-table/columns/data-table-column-factory';
import { useDataTable } from '@/hooks/use-data-table';
const customers = Array.from({ length: 120 }, (_, index) => ({
  id: String(index + 1),
  name: '示例客户 ' + (index + 1),
  contact: ['陈晓', '林悦', '周宁'][index % 3],
  email: 'customer' + (index + 1) + '@example.com'
}));
type Customer = (typeof customers)[number];
const dsl = createDataTableColumnDsl<Customer>();
const columns = [
  dsl.field('name', '客户名称', { filter: 'text' }),
  dsl.field('contact', '联系人', { filter: 'text' })
];
function Candidates({ context }: { context: ObjectPickerTableContext<Customer> }) {
  const { table } = useDataTable({
    tableId: 'gallery-customer-picker',
    columns,
    rowId: 'id',
    filteringMode: 'client',
    paginationMode: 'client',
    data: customers,
    showSelectColumn: true,
    rowSelection: context.rowSelection,
    onRowSelectionChange: (updater) => context.onRowSelectionChange(updater, table.options.data)
  });
  return (
    <DataTable table={table}>
      <DataTableToolbar table={table} />
    </DataTable>
  );
}
export default function CustomerPicker() {
  const [selected, setSelected] = useState<Customer[]>([]);
  const [draft, setDraft] = useState<Customer[] | null>(null);
  return (
    <div className='grid justify-items-center gap-4'>
      <Button onClick={() => setDraft(selected)}>选择客户</Button>
      <p className='text-muted-foreground text-sm'>{selected.map((row) => row.name).join('、')}</p>
      {draft && (
        <ObjectPicker
          title='选择客户'
          selectedItems={draft}
          getKey={(item) => item.id}
          getLabel={(item) => item.name}
          getCode={(item) => item.email}
          onSelectionChange={setDraft}
          renderTable={(context) => <Candidates context={context} />}
          onConfirm={(items) => {
            setSelected(items);
            setDraft(null);
          }}
          onClose={() => setDraft(null)}
        />
      )}
    </div>
  );
}
