import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { DisabledTooltip } from '@/components/ui/disabled-tooltip';
import { toast } from 'sonner';

export default function Actions() {
  const [name, setName] = useState('华东客户');
  const [saved, setSaved] = useState('');
  const [pending, setPending] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const invalid = !name.trim();
  return (
    <form
      className='grid w-full max-w-sm gap-4'
      onSubmit={(event) => {
        event.preventDefault();
        if (pending || invalid) return;
        setPending(true);
        timer.current = window.setTimeout(() => {
          setSaved(name);
          setPending(false);
          toast.success('示例已保存');
        }, 600);
      }}
    >
      <div className='flex items-center justify-between'>
        <label className='text-sm font-medium' htmlFor='gallery-name'>
          客户分组
        </label>
        <Badge variant='secondary'>{saved === name && !invalid ? '已保存' : '草稿'}</Badge>
      </div>
      <Input
        id='gallery-name'
        disabled={pending}
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder='请输入分组名称'
      />
      <div className='flex justify-end gap-2'>
        <Button type='button' variant='outline' disabled={pending} onClick={() => setName('')}>
          清空
        </Button>
        <DisabledTooltip disabled={invalid} reason='请先填写分组名称'>
          <Button type='submit' disabled={invalid} isLoading={pending}>
            保存分组
          </Button>
        </DisabledTooltip>
      </div>
    </form>
  );
}
