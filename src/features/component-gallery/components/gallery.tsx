import { lazy, Suspense, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Icons } from '@/components/icons';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { copyTextToClipboard } from '@/lib/browser/copy-text-to-clipboard';
import { cn } from '@/lib/utils';

const modules = import.meta.glob<{ default: React.ComponentType }>([
  './*.tsx',
  '!./gallery.tsx',
  '../../forms/components/sheet-form-demo.tsx',
  '../../forms/components/multi-step-config-form.tsx'
]);
const source = import.meta.glob<string>(
  [
    './*.tsx',
    '!./gallery.tsx',
    '../../forms/components/sheet-form-demo.tsx',
    '../../forms/components/multi-step-config-form.tsx'
  ],
  { query: '?raw', import: 'default' }
);
function sample(
  group: string,
  id: string,
  name: string,
  component: string,
  summary: string,
  guide: string,
  file = './' + id + '.tsx'
) {
  return {
    group,
    id,
    name,
    component,
    summary,
    guide,
    file,
    Preview: lazy(modules[file]),
    Code: lazy(async () => {
      const code = await source[file]();
      return {
        default: () => (
          <div className='relative'>
            <Button
              className='absolute right-3 top-3'
              size='sm'
              variant='secondary'
              onClick={() => copy(code)}
            >
              复制代码
            </Button>
            <pre className='max-h-96 overflow-auto rounded-lg bg-zinc-950 p-5 pt-14 text-xs leading-6 text-zinc-100'>
              <code>{code}</code>
            </pre>
          </div>
        )
      };
    })
  };
}
async function copy(text: string) {
  if (await copyTextToClipboard(text)) toast.success('已复制');
  else window.prompt('请选择并手动复制', text);
}
const examples = [
  sample(
    '基础组件',
    'actions',
    '按钮与反馈',
    'Button',
    '组合输入框、状态徽标和提交操作。',
    '清空名称后悬停或聚焦禁用按钮，查看原因。用 disabled 控制可用性，用 isLoading 防止重复提交。Badge 仅展示状态。'
  ),
  sample(
    '表单与选择',
    'date-time',
    '时间与时长',
    'DateTimePicker',
    '选择一个时间点，单独设置提前提醒的时长。',
    '用 value 和 onChange 控制输入。时长同时保存数值与单位，失焦时检查是否大于零。'
  ),
  sample(
    '表单与选择',
    'employee',
    '员工选择',
    'EmployeePickerDialog',
    '按组织选人，搜索姓名或工号，跨部门多选。',
    'value 传入完整名单。确认时通过 onConfirm 写回，取消时保留原值。'
  ),
  sample(
    '表单与选择',
    'object-picker',
    '业务对象选择',
    'ObjectPicker',
    '从客户表格跨页选择，搜索已选名单。',
    '通过稳定主键去重。筛选和翻页只改变候选项，确认前维护独立草稿。'
  ),
  sample(
    '表单与选择',
    'department',
    '部门树选择',
    'SingleTreeCombobox',
    '在多级组织中搜索并选择归属部门。',
    '层级数据用树选择，平铺选项用单选框。保存部门 ID，停用项只读。按 Escape 关闭下拉。'
  ),
  sample(
    '数据展示',
    'list',
    '标准列表',
    'DataTable',
    '按客户名称、部门树、合作状态和客户来源组合筛选，体验行操作和加载状态。',
    '在归属部门中勾选「区域销售部」，会同时选中华东组和华南组。再选择「合作中」，可看到两家客户。首次加载时配合使用 isLoading 和 loadingSkeleton 显示骨架屏，用 getStatusConfig 区分空数据、无匹配结果和失败。重试只重新查询，保留已填的筛选条件。'
  ),
  sample(
    '数据展示',
    'filtering',
    '表格筛选',
    'DataTable',
    '在工具栏搜索客户名称、多选行业，再用表头漏斗筛选城市。',
    '输入「星河」，勾选「软件」和「制造」，再打开城市表头的漏斗，搜索「杭州」并按 Enter，结果只剩「星河科技」。将 filteringMode 设为 client 后，工具栏筛选完整数组，表头只筛选当前页。修改工具栏条件会清空表头选择。'
  ),
  sample(
    '数据展示',
    'timeline',
    '时间线',
    'Timeline',
    '切换查看订单各阶段的操作记录。',
    '按时间排序，用 active 标识当前项。用 Tab 移动焦点，按回车查看详情，不依赖颜色表达状态。'
  ),
  sample(
    '浮层与反馈',
    'image',
    '图片预览',
    'ImagePreview',
    '点开头像，试用翻页、缩放和旋转。',
    '图片分组保持稳定，index 和 open 由调用方控制。按 Escape 返回缩略图，加载本地文件时在关闭后释放临时 URL。'
  ),
  sample(
    '页面与工作区',
    'multi-step',
    '分步表单',
    'Form',
    '分步骤收集配置，保留已填写的字段。',
    '将相关字段放在同一步，进入下一步前校验当前输入。最终提交时校验完整数据。',
    '../../forms/components/multi-step-config-form.tsx'
  ),
  sample(
    '数据展示',
    'row-detail',
    '行内明细',
    'DataTable',
    '点击订单编号旁的箭头，就地查看商品明细。',
    '通过 rowDetail.columnId 指定展开列，使用稳定的 rowId。明细不参与分页或选区。层级数据用树表，需要持续对照多条记录时用底部分屏。'
  ),
  sample(
    '数据展示',
    'tree',
    '树形表格',
    'DataTable',
    '点击箭头逐层展开 30 个资源下的授权规则和员工，勾选只作用于当前节点。',
    '用 getSubRows 提供子节点，tree.columnId 指定树列。父子勾选独立，编辑使用抽屉。树表不与行内明细、底部分屏混用。'
  ),
  sample(
    '数据展示',
    'editing',
    '可编辑表格',
    'DataTable',
    '双击单元格或按 Enter / F2 开始编辑，支持批量粘贴与选区统计。',
    '使用 editableField 定义可编辑列，选择连续单元格后复制或粘贴。数字和日期应校验后再提交，错误时保留输入。'
  ),
  sample(
    '数据展示',
    'diff',
    '文本差异',
    'TextDiff',
    '修改提醒内容，查看新旧版本之间的差异。',
    '用 before 和 after 传入原始文本与草稿。对比只读快照，保留原始换行。'
  ),
  sample(
    '浮层与反馈',
    'sheet',
    '抽屉与弹窗',
    'Sheet',
    '比较侧边编辑和居中确认的交互。',
    '编辑较长内容用 Sheet，短任务用 Dialog。按 Escape 关闭最上层，焦点应返回触发按钮。',
    '../../forms/components/sheet-form-demo.tsx'
  )
];
export default function Gallery({
  example,
  component,
  galleryPath = '/components'
}: {
  example?: string;
  component?: string;
  galleryPath?: '/components' | '/elements/components';
}) {
  const [query, setQuery] = useState('');
  const [reset, setReset] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [codeId, setCodeId] = useState('');
  const current =
    examples.find((item) => item.id === example) ??
    examples.find((item) => item.component === component) ??
    examples[0];
  const { Preview, Code } = current;
  const code = codeId === current.id;
  const matches = examples.filter((item) =>
    [item.name, item.component, item.summary, item.group, item.guide]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );
  const table = current.component === 'DataTable';
  return (
    <div className='mx-auto grid w-full max-w-[1600px] min-w-0 gap-5 lg:grid-cols-[216px_minmax(0,1fr)]'>
      {!expanded && (
        <aside className='min-w-0 space-y-4'>
          <h1 className='text-xl font-semibold'>组件规范</h1>
          <div className='relative'>
            <Icons.search className='text-muted-foreground absolute top-3 left-3 size-4' />
            <Input
              aria-label='搜索组件'
              placeholder='搜索名称或用途'
              className='pl-9'
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <nav aria-label='组件目录' className='flex gap-2 overflow-x-auto lg:block lg:space-y-5'>
            {[...new Set(matches.map((item) => item.group))].map((group) => (
              <div key={group} className='flex gap-1 lg:grid'>
                <h2 className='text-muted-foreground mb-1 hidden px-3 text-xs font-medium lg:block'>
                  {group}
                </h2>
                {matches
                  .filter((item) => item.group === group)
                  .map((item) => (
                    <Link
                      key={item.id}
                      to={galleryPath}
                      search={{ component: item.component, example: item.id }}
                      aria-current={current === item ? 'page' : undefined}
                      className={cn(
                        'hover:bg-muted rounded-md px-3 py-2 text-sm whitespace-nowrap',
                        current === item && 'bg-primary/10 text-primary font-medium'
                      )}
                    >
                      {item.name}
                    </Link>
                  ))}
              </div>
            ))}
            {!matches.length && (
              <Button variant='ghost' onClick={() => setQuery('')}>
                无匹配，清空搜索
              </Button>
            )}
          </nav>
        </aside>
      )}
      <section className={cn('min-w-0 space-y-5', expanded && 'lg:col-span-2')}>
        <header className='flex flex-wrap items-start justify-between gap-3'>
          <div>
            <p className='text-muted-foreground mb-1 font-mono text-xs'>{current.component}</p>
            <h2 className='text-2xl font-semibold'>{current.name}</h2>
            <p className='text-muted-foreground mt-2 text-sm'>{current.summary}</p>
          </div>
          <Button size='sm' variant='outline' onClick={() => copy(window.location.href)}>
            <Icons.externalLink />
            复制链接
          </Button>
        </header>
        <Card className='gap-0 overflow-hidden p-0'>
          <div className='flex flex-wrap items-center justify-between border-b px-4 py-2'>
            <h3 className='text-sm font-medium'>交互预览</h3>
            <div className='flex gap-1'>
              <Button size='sm' variant='ghost' onClick={() => setReset((n) => n + 1)}>
                <Icons.rotateClockwise />
                重置示例
              </Button>
              <Button
                size='icon'
                variant='ghost'
                aria-label={expanded ? '收起预览' : '扩大预览'}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? <Icons.minimize /> : <Icons.maximize />}
              </Button>
            </div>
          </div>
          <div
            key={current.id + reset}
            className={cn(
              'flex min-w-0 flex-col',
              table
                ? [
                    'p-3 md:p-4 [--page-container-padding-x:0px]',
                    expanded && '[--table-preview-height:68vh]'
                  ]
                : [
                    'bg-muted/20 overflow-auto p-4 md:p-6',
                    'min-h-72 items-center justify-center',
                    expanded && 'h-[68vh]'
                  ]
            )}
          >
            <Suspense fallback='加载示例…'>
              <Preview />
            </Suspense>
          </div>
        </Card>
        <div className='flex gap-4 border-b'>
          {['使用规范', '示例代码'].map((label, i) => (
            <button
              key={label}
              type='button'
              className={cn(
                'flex items-center gap-1 border-b-2 pb-2 text-sm font-medium',
                code === Boolean(i) ? 'border-primary' : 'text-muted-foreground border-transparent'
              )}
              aria-pressed={code === Boolean(i)}
              onClick={() => setCodeId(i ? current.id : '')}
            >
              {i === 1 && <Icons.code size={16} />}
              {label}
            </button>
          ))}
        </div>
        {code ? (
          <Suspense fallback='加载代码…'>
            <Code />
          </Suspense>
        ) : (
          <div className='space-y-3 text-sm leading-7'>
            <p>{current.guide}</p>
            <p className='text-muted-foreground break-all text-xs'>
              示例文件{' '}
              <code>
                {current.file.startsWith('../../')
                  ? 'src/features/' + current.file.slice(6)
                  : 'src/features/component-gallery/components/' + current.file.slice(2)}
              </code>
            </p>
            <div className='flex flex-wrap gap-3 text-primary underline underline-offset-4'>
              {table ? (
                <Link to='/elements/data-table-editable-choice'>可编辑选择表格</Link>
              ) : (
                <Link to='/forms/basic'>基础表单</Link>
              )}
              <Link to='/forms/overlay-contract'>树选择与浮层</Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
