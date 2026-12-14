import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { MultipleTreeCombobox, SingleTreeCombobox } from './tree-combobox';

const items = [
  { value: 'available', label: '可选节点' },
  { value: 'disabled', label: '禁用节点', disabled: true, disabledReason: '已停用' }
];

afterEach(cleanup);

it('renders ancestor path labels in the trigger when pathLabels is enabled', async () => {
  const nested = [
    {
      value: 'asia',
      label: '亚洲',
      disabled: true,
      children: [{ value: 'CN', label: '中国' }]
    }
  ];
  render(
    <SingleTreeCombobox
      items={nested}
      triggerLabel='所属国家/地区'
      open={false}
      onOpenChange={vi.fn()}
      search=''
      onSearchChange={vi.fn()}
      value='CN'
      onValueChange={vi.fn()}
      pathLabels
    />
  );
  expect(screen.getByRole('combobox', { name: '所属国家/地区' })).toHaveTextContent('亚洲 / 中国');
});

it('selects a tree value, closes the popup and clears the controlled search', async () => {
  const user = userEvent.setup();
  function Harness() {
    const [open, setOpen] = useState(false);
    const [value, setValue] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    return (
      <>
        <SingleTreeCombobox
          items={items}
          triggerLabel='选择节点'
          open={open}
          onOpenChange={setOpen}
          search={search}
          onSearchChange={setSearch}
          value={value}
          onValueChange={setValue}
        />
        <output>{`${value ?? ''}:${search}`}</output>
      </>
    );
  }
  render(<Harness />);
  await user.click(screen.getByRole('combobox', { name: '选择节点' }));
  await user.type(screen.getByRole('searchbox', { name: '搜索选择节点' }), '可选');
  await user.click(screen.getByRole('treeitem', { name: '可选节点' }));
  expect(screen.getByRole('combobox', { name: '选择节点' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  expect(screen.getByRole('status')).toHaveTextContent('available:');
});

it('preserves unknown values in the trigger and allows explicitly clearing multiple selections', async () => {
  const user = userEvent.setup();
  const changed = vi.fn();
  render(
    <MultipleTreeCombobox
      items={items}
      triggerLabel='选择节点'
      open
      onOpenChange={vi.fn()}
      search=''
      onSearchChange={vi.fn()}
      value={['missing']}
      onValueChange={changed}
    />
  );
  expect(screen.getByRole('combobox', { name: '选择节点' })).toHaveTextContent('失效引用 missing');
  await user.click(screen.getByRole('button', { name: '清除选择' }));
  expect(changed).toHaveBeenCalledWith([]);
});

it('禁选的父节点可展开且不会触发选择', async () => {
  const user = userEvent.setup();
  const changed = vi.fn();
  render(
    <SingleTreeCombobox
      items={[
        {
          value: 'group',
          label: '组',
          disabled: true,
          children: [{ value: 'leaf', label: '子项' }]
        }
      ]}
      triggerLabel='组织'
      open
      onOpenChange={vi.fn()}
      search=''
      onSearchChange={vi.fn()}
      value={null}
      onValueChange={changed}
    />
  );
  expect(screen.queryByText('子项')).toBeNull();
  await user.click(screen.getByText('组'));
  expect(changed).not.toHaveBeenCalled();
  await user.click(screen.getByText('子项'));
  expect(changed).toHaveBeenCalledExactlyOnceWith('leaf');
});
