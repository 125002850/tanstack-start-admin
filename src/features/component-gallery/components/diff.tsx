import { useState } from 'react';
import { TextDiff } from '@/components/text-diff/text-diff';
import { Textarea } from '@/components/ui/textarea';
const initial = '通知渠道：飞书\n提醒间隔：30 分钟\n接收对象：客户经理';
export default function DiffExample() {
  const [value, setValue] = useState(initial.replace('30', '15'));
  return (
    <div className='grid w-full gap-4'>
      <Textarea
        aria-label='修改后的内容'
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <TextDiff before={initial} after={value} afterLabel='当前草稿' />
    </div>
  );
}
