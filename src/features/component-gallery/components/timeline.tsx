import { useState } from 'react';
import { Timeline, TimelineItem } from '@/components/ui/timeline';
const events = [
  ['提交需求', '09:00', '已填写订单号和数量'],
  ['复核数量', '09:30', '已核对仓库库存'],
  ['安排发货', '10:15', '已生成配送任务']
];
export default function History() {
  const [active, setActive] = useState(2);
  return (
    <Timeline aria-label='订单记录' className='w-64'>
      {events.map(([name, time, note], index) => (
        <TimelineItem key={name} active={active === index}>
          <button
            type='button'
            onClick={() => setActive(index)}
            aria-pressed={active === index}
            className='flex w-full items-center justify-between text-sm font-medium leading-6'
          >
            {name}
            <span className='text-muted-foreground text-xs'>{time}</span>
          </button>
          {active === index && <p className='text-muted-foreground mt-1 text-sm'>{note}</p>}
        </TimelineItem>
      ))}
    </Timeline>
  );
}
