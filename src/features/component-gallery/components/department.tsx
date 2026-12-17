import { useState } from 'react';
import { SingleTreeCombobox } from '@/components/ui/tree-combobox';
const departments = [
  {
    value: 'hq',
    label: '总部',
    children: [
      {
        value: 'sales',
        label: '销售部',
        children: [
          { value: 'east', label: '华东组' },
          { value: 'west', label: '西部组（停用）', disabled: true }
        ]
      },
      { value: 'design', label: '设计部' }
    ]
  }
];
export default function Departments() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [value, setValue] = useState<string | null>(null);
  return (
    <div className='grid w-full max-w-sm gap-2 text-sm'>
      归属部门
      <SingleTreeCombobox
        triggerLabel='归属部门'
        items={departments}
        open={open}
        onOpenChange={setOpen}
        search={search}
        onSearchChange={setSearch}
        defaultExpandedValues={['hq', 'sales']}
        pathLabels
        value={value}
        onValueChange={setValue}
      />
    </div>
  );
}
