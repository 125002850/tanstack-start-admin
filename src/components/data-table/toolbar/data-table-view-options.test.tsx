import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type VisibilityState
} from '@tanstack/react-table';
import * as React from 'react';

import { createDataTableColumnDsl } from '@/components/data-table/columns/data-table-column-factory';
import { DataTableColumnHeader } from '@/components/data-table/columns/header/data-table-column-header';
import {
  DataTableViewOptions,
  resolveColumnFlowRowCount
} from '@/components/data-table/toolbar/data-table-view-options';

type TestRow = { id: number; name: string; code?: string; amount?: number };

const DATA: TestRow[] = [{ id: 1, name: 'Alice' }];

function ViewOptionsHarness({
  columns,
  iconOnly = false
}: {
  columns: ColumnDef<TestRow>[];
  iconOnly?: boolean;
}) {
  const table = useReactTable({
    data: DATA,
    columns,
    getCoreRowModel: getCoreRowModel()
  });

  return <DataTableViewOptions table={table} iconOnly={iconOnly} />;
}

function OrderedViewOptionsHarness({
  hasCustomOrder,
  onReset
}: {
  hasCustomOrder: boolean;
  onReset: () => void;
}) {
  const table = useReactTable({
    data: DATA,
    columns: [
      { accessorKey: 'id', header: 'ID' },
      { accessorKey: 'name', header: 'Name' }
    ],
    state: {
      columnOrder: ['name', 'id']
    },
    meta: {
      dataTableColumnOrder: {
        hasCustomOrder,
        reset: onReset
      }
    },
    getCoreRowModel: getCoreRowModel()
  });

  return <DataTableViewOptions table={table} />;
}

function ControlledOrderViewOptionsHarness({ columnOrder }: { columnOrder: string[] }) {
  const table = useReactTable({
    data: DATA,
    columns: [
      { accessorKey: 'id', header: 'ID' },
      { accessorKey: 'name', header: 'Name' }
    ],
    state: {
      columnOrder
    },
    getCoreRowModel: getCoreRowModel()
  });

  return <DataTableViewOptions table={table} />;
}

function InteractiveViewOptionsHarness() {
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [columnOrder, setColumnOrder] = React.useState<string[]>(['id', 'name']);
  const table = useReactTable({
    data: DATA,
    columns: [
      { accessorKey: 'id', header: 'ID' },
      { accessorKey: 'name', header: 'Name' }
    ],
    state: {
      columnVisibility,
      columnOrder
    },
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    getCoreRowModel: getCoreRowModel()
  });

  return (
    <>
      <DataTableViewOptions table={table} />
      <span data-testid='id-visible'>{String(table.getColumn('id')?.getIsVisible())}</span>
      <span data-testid='name-visible'>{String(table.getColumn('name')?.getIsVisible())}</span>
      <span data-testid='column-order'>{JSON.stringify(columnOrder)}</span>
    </>
  );
}

function DslTextViewOptionsHarness() {
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const columnDsl = React.useMemo(() => createDataTableColumnDsl<TestRow>(), []);
  const columns = React.useMemo<ColumnDef<TestRow>[]>(
    () => [columnDsl.field('id', '编号'), columnDsl.field('name', '姓名')],
    [columnDsl]
  );
  const table = useReactTable({
    data: DATA,
    columns,
    state: {
      columnVisibility
    },
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel()
  });

  return <DataTableViewOptions table={table} />;
}

function PanelMetaViewOptionsHarness() {
  const columnDsl = React.useMemo(() => createDataTableColumnDsl<TestRow>(), []);
  const columns = React.useMemo<ColumnDef<TestRow>[]>(
    () => [
      columnDsl.field('id', '编号', { columnPanelReorder: false }),
      columnDsl.field('name', '姓名'),
      columnDsl.field('code', '编码'),
      columnDsl.field('amount', '金额', { columnPanelVisible: false })
    ],
    [columnDsl]
  );
  const table = useReactTable({
    data: DATA,
    columns,
    getCoreRowModel: getCoreRowModel()
  });

  return <DataTableViewOptions table={table} />;
}

function getCommandItemLabels() {
  return Array.from(document.body.querySelectorAll('[data-slot="command-item"]')).map((item) =>
    item.textContent?.trim()
  );
}

afterEach(cleanup);

beforeAll(() => {
  Object.defineProperty(window.HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn()
  });
});

describe('resolveColumnFlowRowCount', () => {
  it('fills down the available height before starting the next column', () => {
    expect(
      resolveColumnFlowRowCount({
        availableListHeight: 134,
        itemHeight: 32,
        rowGap: 2,
        itemCount: 8
      })
    ).toBe(4);
    expect(
      resolveColumnFlowRowCount({
        availableListHeight: 133,
        itemHeight: 32,
        rowGap: 2,
        itemCount: 8
      })
    ).toBe(3);
  });

  it('keeps a single column when every item fits in the available height', () => {
    expect(
      resolveColumnFlowRowCount({
        availableListHeight: 400,
        itemHeight: 32,
        rowGap: 2,
        itemCount: 8
      })
    ).toBe(8);
  });

  it('falls back to one column when height cannot be measured', () => {
    expect(
      resolveColumnFlowRowCount({
        availableListHeight: 0,
        itemHeight: 0,
        rowGap: 0,
        itemCount: 8
      })
    ).toBe(8);
  });

  it('starts the next column when the panel cannot fit one full row', () => {
    expect(
      resolveColumnFlowRowCount({
        availableListHeight: 20,
        itemHeight: 32,
        rowGap: 2,
        itemCount: 8
      })
    ).toBe(1);
  });
});

describe('DataTableViewOptions', () => {
  it('renders the default trigger with visible text', () => {
    render(
      <ViewOptionsHarness
        columns={[
          { accessorKey: 'id', header: 'ID' },
          { accessorKey: 'name', header: 'Name' }
        ]}
      />
    );

    expect(screen.getByRole('button', { name: '切换表格列显示' })).toBeInTheDocument();
    expect(screen.getByText('显示列')).toBeInTheDocument();
  });

  it('renders an icon-only trigger without visible text when requested', () => {
    render(
      <ViewOptionsHarness
        iconOnly
        columns={[
          { accessorKey: 'id', header: 'ID' },
          { accessorKey: 'name', header: 'Name' }
        ]}
      />
    );

    const trigger = screen.getByRole('button', { name: '切换表格列显示' });
    expect(trigger).toHaveClass('w-8', 'p-0');
    expect(screen.queryByText('显示列')).toBeNull();
  });

  it('returns null when there are no hideable data columns', () => {
    render(
      <ViewOptionsHarness
        columns={[
          { accessorKey: 'id', header: 'ID', enableHiding: false },
          { accessorKey: 'name', header: 'Name', enableHiding: false }
        ]}
      />
    );

    expect(screen.queryByRole('button', { name: '切换表格列显示' })).toBeNull();
  });

  it('falls back to the rendered header title when meta.label is omitted', async () => {
    const user = userEvent.setup();

    render(
      <ViewOptionsHarness
        columns={[
          {
            accessorKey: 'id',
            header: ({ column }) => <DataTableColumnHeader column={column} title='编号' />
          },
          { accessorKey: 'name', header: '姓名' }
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));

    expect(await screen.findByText('编号')).toBeInTheDocument();
    expect(screen.getByText('姓名')).toBeInTheDocument();
  });

  it('keeps columnDsl.field labels after the column is hidden', async () => {
    const user = userEvent.setup();

    render(<DslTextViewOptionsHarness />);

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));

    const nameItem = await screen.findByText('姓名');
    await user.click(nameItem);

    expect(screen.getByText('姓名')).toBeInTheDocument();
    expect(screen.queryByText('name')).toBeNull();
  });

  it('honors column panel visibility and reorder metadata', async () => {
    const user = userEvent.setup();

    render(<PanelMetaViewOptionsHarness />);

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));

    expect(await screen.findByText('编号')).toBeInTheDocument();
    expect(screen.getByText('姓名')).toBeInTheDocument();
    expect(screen.getByText('编码')).toBeInTheDocument();
    expect(screen.queryByText('金额')).toBeNull();
    expect(screen.queryByRole('button', { name: '拖拽调整 编号 列顺序' })).toBeNull();
    expect(screen.getByRole('button', { name: '拖拽调整 姓名 列顺序' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '拖拽调整 编码 列顺序' })).toBeInTheDocument();
    expect(
      document.body.querySelectorAll('[data-slot="data-table-view-option-sortable"]')
    ).toHaveLength(2);
  });

  it('renders columns in table order and keeps reset order at the bottom', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();

    render(<OrderedViewOptionsHarness hasCustomOrder onReset={onReset} />);

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));

    expect(getCommandItemLabels()).toEqual(['Name', 'ID']);
    expect(
      document.body.querySelector('[data-slot="data-table-view-options-footer"]')
    ).toHaveTextContent('重置顺序');

    await user.click(screen.getByRole('button', { name: '重置顺序' }));

    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('updates the open menu when column order changes', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ControlledOrderViewOptionsHarness columnOrder={['id', 'name']} />);

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));

    expect(getCommandItemLabels()).toEqual(['ID', 'Name']);

    rerender(<ControlledOrderViewOptionsHarness columnOrder={['name', 'id']} />);

    expect(getCommandItemLabels()).toEqual(['Name', 'ID']);
  });

  it('keeps the reset order action outside the scrollable column list', async () => {
    const user = userEvent.setup();

    render(<OrderedViewOptionsHarness hasCustomOrder onReset={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));

    const commandList = document.body.querySelector<HTMLElement>('[data-slot="command-list"]');
    const footer = document.body.querySelector<HTMLElement>(
      '[data-slot="data-table-view-options-footer"]'
    );

    expect(commandList).toHaveClass(
      'max-h-none',
      'min-h-0',
      'min-w-0',
      'flex-1',
      'overflow-x-auto',
      'overflow-y-auto'
    );
    expect(commandList).toHaveTextContent('Name');
    expect(commandList).not.toHaveTextContent('重置顺序');
    expect(footer).toHaveTextContent('重置顺序');
  });

  it('opens as a wider adaptive multi-column grid within the viewport', async () => {
    const user = userEvent.setup();

    render(
      <ViewOptionsHarness
        columns={[
          { accessorKey: 'id', header: 'ID' },
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'code', header: 'Code' },
          { accessorKey: 'amount', header: 'Amount' }
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));

    const content = document.body.querySelector<HTMLElement>('[data-table-view-options-content]');
    const panel = document.body.querySelector<HTMLElement>(
      '[data-slot="data-table-view-options-panel"]'
    );
    const commandList = document.body.querySelector<HTMLElement>('[data-slot="command-list"]');
    const columnList = document.body.querySelector<HTMLElement>(
      '[data-slot="data-table-view-options-column-list"]'
    );

    expect(content).toHaveClass(
      'w-max',
      'max-w-[min(92vw,var(--radix-popover-content-available-width))]'
    );
    expect(content).not.toHaveClass('min-w-56');
    expect(content).not.toHaveClass('w-[min(92vw,48rem)]');
    expect(panel).toHaveClass(
      'flex',
      'max-h-[min(40rem,var(--radix-popover-content-available-height))]',
      'flex-col',
      'overflow-hidden'
    );
    expect(commandList).toHaveClass(
      'max-h-none',
      'min-h-0',
      'min-w-0',
      'flex-1',
      'overflow-x-auto',
      'overflow-y-auto'
    );
    expect(columnList).toHaveAttribute('data-layout', 'columns');
    expect(columnList).toHaveAttribute('data-column-flow-rows', '4');
    expect(columnList).toHaveStyle({ gridTemplateRows: 'repeat(4, auto)' });
    expect(columnList).toHaveClass('grid', 'w-max', 'grid-flow-col', 'auto-cols-max', 'gap-0.5');
    const nameLabel = columnList?.querySelector(
      '[data-column-id="name"] [data-overflow-tooltip-text]'
    );
    expect(nameLabel).toHaveClass('whitespace-nowrap');
    expect(nameLabel).not.toHaveClass('truncate');
    expect(screen.queryByRole('button', { name: '展开全部列字段' })).toBeNull();
    expect(screen.queryByRole('button', { name: '收起列字段列表' })).toBeNull();
  });

  it('highlights and scrolls to matching columns without filtering the list', async () => {
    const user = userEvent.setup();
    const scrollIntoView = vi.spyOn(window.HTMLElement.prototype, 'scrollIntoView');

    render(
      <ViewOptionsHarness
        columns={[
          { accessorKey: 'id', header: 'ID' },
          { accessorKey: 'name', header: 'Name' },
          { accessorKey: 'code', header: 'Code' },
          { accessorKey: 'amount', header: 'Amount' }
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));
    const searchInput = screen.getByPlaceholderText('搜索列...');
    await user.type(searchInput, 'nam');

    expect(getCommandItemLabels()).toEqual(['ID', 'Name', 'Code', 'Amount']);
    expect(
      document.body.querySelector('[data-slot="data-table-view-options-no-match"]')
    ).toBeNull();

    const nameItem = screen.getByText('Name').closest('[data-slot="command-item"]');
    const idItem = screen.getByText('ID').closest('[data-slot="command-item"]');
    if (!nameItem || !idItem) {
      throw new Error('command items not found');
    }

    expect(nameItem).toHaveAttribute('data-search-match', 'true');
    expect(nameItem).toHaveClass('bg-primary/15', 'text-primary');
    expect(nameItem).not.toHaveAttribute('data-search-dimmed');
    expect(idItem).not.toHaveAttribute('data-search-match');
    expect(idItem).toHaveAttribute('data-search-dimmed', 'true');
    expect(idItem).toHaveClass('opacity-45');

    expect(nameItem).toHaveAttribute('aria-selected', 'true');
    expect(scrollIntoView.mock.instances.at(-1)).toBe(nameItem);

    const scrollCallsAfterFirstMatch = scrollIntoView.mock.calls.length;
    await user.type(searchInput, 'e');

    expect(screen.getByText('Name').closest('[data-slot="command-item"]')).toHaveAttribute(
      'data-search-match',
      'true'
    );
    expect(scrollIntoView.mock.calls.length).toBe(scrollCallsAfterFirstMatch);

    scrollIntoView.mockRestore();
  });

  it('shows a no-match hint while keeping the full column list dimmed', async () => {
    const user = userEvent.setup();

    render(
      <ViewOptionsHarness
        columns={[
          { accessorKey: 'id', header: 'ID' },
          { accessorKey: 'name', header: 'Name' }
        ]}
      />
    );

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));
    await user.type(screen.getByPlaceholderText('搜索列...'), 'zzz');

    expect(getCommandItemLabels()).toEqual(['ID', 'Name']);
    expect(
      document.body.querySelector('[data-slot="data-table-view-options-no-match"]')
    ).toHaveTextContent('未匹配到列');

    for (const label of ['ID', 'Name']) {
      const item = screen.getByText(label).closest('[data-slot="command-item"]');
      expect(item).toHaveAttribute('data-search-dimmed', 'true');
      expect(item).not.toHaveAttribute('data-search-match');
    }
  });

  it('disables reset order when the table is already in its initial order', async () => {
    const user = userEvent.setup();

    render(<OrderedViewOptionsHarness hasCustomOrder={false} onReset={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));

    expect(screen.getByRole('button', { name: '重置顺序' })).toBeDisabled();
  });

  it('shows hover-only drag handles without changing the row toggle behavior', async () => {
    const user = userEvent.setup();

    render(<InteractiveViewOptionsHarness />);

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));

    const handle = screen.getByRole('button', { name: '拖拽调整 Name 列顺序' });
    expect(handle).toHaveClass(
      'opacity-0',
      'group-hover/view-option:opacity-100',
      'group-focus-within/view-option:opacity-100'
    );

    await user.click(handle);

    expect(screen.getByTestId('name-visible').textContent).toBe('true');

    const nameItem = screen.getByText('Name').closest('[data-slot="command-item"]');
    if (!nameItem) throw new Error('Name command item not found');

    await user.click(nameItem);

    expect(screen.getByTestId('name-visible').textContent).toBe('false');

    await user.click(nameItem);

    expect(screen.getByTestId('name-visible').textContent).toBe('true');
  });

  it('does not toggle the item that receives pointerup after a drag starts', async () => {
    const user = userEvent.setup();

    render(<InteractiveViewOptionsHarness />);

    await user.click(screen.getByRole('button', { name: '切换表格列显示' }));

    const handle = screen.getByRole('button', { name: '拖拽调整 Name 列顺序' });
    const idItem = screen.getByText('ID').closest('[data-slot="command-item"]');
    if (!idItem) throw new Error('ID command item not found');

    fireEvent.mouseDown(handle, { button: 0, clientX: 4, clientY: 4 });
    fireEvent.mouseMove(document, { buttons: 1, clientX: 4, clientY: 24 });
    fireEvent.pointerUp(idItem, { clientX: 4, clientY: 24 });
    fireEvent.mouseUp(document, { clientX: 4, clientY: 24 });

    expect(screen.getByTestId('id-visible').textContent).toBe('true');
  });
});
