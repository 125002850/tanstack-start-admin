import '@/styles/globals.css';
import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider
} from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ImagePreview } from '@/components/image-preview';
import ThemeProvider from '@/components/themes/theme-provider';
import { ActiveThemeProvider } from '@/components/themes/active-theme';
import { TextDiff } from '@/components/text-diff/text-diff';
import { Button } from '@/components/ui/button';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import KBar from '@/components/kbar';
import { Sheet, SheetContent, SheetFooter, SheetTrigger, SheetTitle } from '@/components/ui/sheet';
import { SearchCombobox } from '@/components/ui/search-combobox';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { MultipleChoiceCombobox } from '@/components/ui/choice-combobox';
import { Input } from '@/components/ui/input';
import { Field, FieldLabel } from '@/components/ui/field';
import { createDataTableColumnDsl } from '@/components/data-table/columns/data-table-column-factory';
import { DataTableViewOptions } from '@/components/data-table/toolbar/data-table-view-options';
import { DataTableContent } from '@/components/data-table/core/data-table-content';
import { useDataTable } from '@/hooks/use-data-table';
import { useFormErrorNavigation } from '@/hooks/use-form-error-navigation';
import { useWorkspaceDirtyGuard } from '@/features/workspace-tabs/hooks/use-workspace-dirty-guard';
import { WorkspaceDirtyGuardDialog } from '@/features/workspace-tabs/components/workspace-dirty-guard-dialog';
import { SharedFoundationExamples } from './shared-foundation-examples';

const choices = [
  { value: 'A', label: '候选 A' },
  { value: 'B', label: '候选 B' },
  ...Array.from({ length: 32 }, (_, index) => ({
    value: String(index),
    label: '扩展选项 ' + index
  }))
];
const picture = (fill: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><rect width="1600" height="1000" fill="${fill}"/><circle cx="800" cy="500" r="180" fill="white"/></svg>`
  )}`;
const images = [
  { id: 'first', src: picture('#186b80'), width: 1600, height: 1000, title: '第一张图片' },
  { id: 'second', src: picture('#805518'), width: 1600, height: 1000, title: '第二张图片' }
];
type Row = { id: string } & Record<string, string>;
const dsl = createDataTableColumnDsl<Row>();
const columns = [
  dsl.field('id', '编号', { size: 120 }),
  ...Array.from({ length: 28 }, (_, i) => dsl.field(`c${i}`, `字段 ${i}`, { size: 120 }))
];
const columnsWithRemark = [
  columns[0],
  dsl.custom({
    id: 'remark',
    title: '明细备注',
    size: 180,
    cell: ({ row }) => (
      <span className='whitespace-normal'>
        {row.index === 0 ? '需要完整显示的明细备注。'.repeat(6) : '-'}
      </span>
    )
  }),
  ...columns.slice(1)
];
const rows: Row[] = Array.from({ length: 400 }, (_, i) => ({
  id: `R-${String(i).padStart(4, '0')}`,
  ...Object.fromEntries(Array.from({ length: 28 }, (_, j) => [`c${j}`, `${i}:${j}`]))
}));

function PreviewExample() {
  const [outer, setOuter] = useState(false);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return (
    <>
      <Button onClick={() => setOuter(true)}>打开附件详情</Button>
      <Dialog open={outer} onOpenChange={setOuter}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>附件详情</DialogTitle>
          <Button onClick={() => setOpen(true)}>查看分组图片</Button>
          <ImagePreview
            open={open}
            onOpenChange={setOpen}
            images={images}
            index={index}
            onIndexChange={setIndex}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function DateExample() {
  const [value, setValue] = useState('2026-12-01T09:30');
  return <DateTimePicker ariaLabel='示例开始' value={value} onChange={setValue} />;
}

function SheetExample() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [choice, setChoice] = useState<(typeof choices)[number] | null>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [value, setValue] = useState<string[]>([]);
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button>打开聚焦示例</Button>
      </SheetTrigger>
      <SheetContent autoFocusFirstField aria-describedby={undefined}>
        <SheetTitle>聚焦示例</SheetTitle>
        <input aria-label='首个字段' />
        <input aria-label='另一个字段' />
        <MultipleChoiceCombobox
          options={choices}
          value={value}
          onValueChange={setValue}
          triggerLabel='抽屉分类'
          placeholder='选择分类'
          portalContainer={host}
          contentSide='bottom'
          avoidCollisions={false}
        />
        <div ref={setHost} data-testid='choice-host' />
        <SearchCombobox
          items={choices.filter((item) => item.label.includes(query))}
          value={choice}
          onValueChange={setChoice}
          open={open}
          onOpenChange={setOpen}
          inputValue={query}
          onInputValueChange={setQuery}
          triggerLabel='抽屉搜索'
          placeholder='选择候选'
          searchPlaceholder='搜索候选'
          emptyText='暂无候选'
          itemToStringLabel={(item) => item?.label ?? ''}
          itemToStringValue={(item) => item?.value ?? ''}
          isItemEqualToValue={(a, b) => a?.value === b?.value}
          getItemKey={(item) => item.value}
          renderItem={(item) => item.label}
        />
        <SheetFooter>
          <Button>保存选择</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function ChoiceExample() {
  const [value, setValue] = useState<string[]>(['A']);
  return (
    <MultipleChoiceCombobox
      options={choices}
      value={value}
      onValueChange={setValue}
      triggerLabel='分类选择'
      placeholder='选择分类'
      header={<Button onClick={() => setValue(['A', 'B'])}>选择全部候选</Button>}
    />
  );
}

function ErrorNavigationExample() {
  const [section, setSection] = useState<'first' | 'second'>('first');
  const email = useRef<HTMLInputElement>(null);
  const navigation = useFormErrorNavigation({
    issues: [] as { path: string }[],
    fields: [{ path: 'email', section: 'second' as const }],
    onActivateSection: setSection,
    onFocus: () => email.current?.focus()
  });
  return (
    <div>
      <Button onClick={() => navigation.navigateToFirstError([{ path: 'email' }])}>
        定位首个错误
      </Button>
      {section === 'second' && (
        <Field>
          <FieldLabel htmlFor='error-email'>邮箱</FieldLabel>
          <Input id='error-email' ref={email} />
        </Field>
      )}
    </div>
  );
}

function DirtyExample() {
  const [value, setValue] = useState('');
  const guard = useWorkspaceDirtyGuard(value.length > 0);
  return (
    <div>
      <Field>
        <FieldLabel htmlFor='dirty-value'>未保存内容</FieldLabel>
        <Input id='dirty-value' value={value} onChange={(event) => setValue(event.target.value)} />
      </Field>
      <Button onClick={() => router.history.push('/done')}>离开示例页</Button>
      <WorkspaceDirtyGuardDialog
        confirmState={guard.confirmState}
        onCancel={guard.cancelDiscard}
        onConfirm={guard.confirmDiscard}
      />
    </div>
  );
}

function ExamplePage() {
  const withRemark = new URLSearchParams(window.location.search).has('measureRowHeight');
  const [measureRowHeight, setMeasureRowHeight] = useState(withRemark);
  const { table } = useDataTable({
    tableId: 'shared-ui-virtual-content',
    data: rows,
    columns: withRemark ? columnsWithRemark : columns,
    rowId: 'id',
    paginationMode: 'client',
    pageSize: 2000,
    showRowNumberColumn: false,
    initialState: { columnPinning: { left: ['id'] } }
  });
  return (
    <main className='flex max-w-full flex-col gap-6 p-6'>
      <DateExample />
      <SheetExample />
      <PreviewExample />
      <ChoiceExample />
      <ErrorNavigationExample />
      <DirtyExample />
      <TextDiff before={'{\n  "name": "old"\n}'} after={'{\n  "name": "new"\n}'} language='json' />
      <div data-testid='virtual-columns'>
        <DataTableViewOptions table={table} />
        {withRemark && (
          <Button onClick={() => setMeasureRowHeight((value) => !value)}>切换动态行高</Button>
        )}
      </div>
      <DataTableContent
        table={table}
        label='虚拟明细表'
        data-testid='virtual-detail'
        className='h-72 w-full max-w-3xl'
        virtualization={{ mode: 'on', columnVirtualizationMode: 'on', measureRowHeight }}
      />
      <SharedFoundationExamples />
    </main>
  );
}

const rootRoute = createRootRoute({ component: Outlet });
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: () => (
    <KBar>
      <ExamplePage />
    </KBar>
  )
});
const doneRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/done',
  component: () => <p>已离开示例页</p>
});
const router = createRouter({
  routeTree: rootRoute.addChildren([indexRoute, doneRoute]),
  history: createMemoryHistory({ initialEntries: ['/'] })
});
createRoot(document.getElementById('root')!).render(
  <ThemeProvider attribute='class' defaultTheme='light' enableSystem={false}>
    <ActiveThemeProvider initialTheme='supabase'>
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ActiveThemeProvider>
  </ThemeProvider>
);
