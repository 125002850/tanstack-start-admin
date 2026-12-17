import { useState } from 'react';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { DurationInput } from '@/components/duration-input';
export default function Schedule() {
  const [date, setDate] = useState('2026-12-18T09:30');
  const [duration, setDuration] = useState({ value: '30', unit: 'minute' });
  const [touched, setTouched] = useState(false);
  const invalid = touched && !(Number(duration.value) > 0);
  return (
    <div className='grid w-full max-w-md gap-3 text-sm'>
      <label htmlFor='gallery-time'>开始时间</label>
      <DateTimePicker id='gallery-time' ariaLabel='开始时间' value={date} onChange={setDate} />
      <label htmlFor='gallery-duration'>提前提醒</label>
      <DurationInput
        id='gallery-duration'
        label='提前提醒'
        type='number'
        min={1}
        value={duration}
        onChange={setDuration}
        onBlur={() => setTouched(true)}
        invalid={invalid}
        units={{ minute: { label: '分钟' }, hour: { label: '小时' }, day: { label: '天' } }}
      />
      {invalid && (
        <p role='alert' className='text-destructive'>
          提醒时长必须大于 0
        </p>
      )}
    </div>
  );
}
