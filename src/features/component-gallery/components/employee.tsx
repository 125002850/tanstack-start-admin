import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  EmployeePickerDialog,
  type EmployeePickerQuery,
  type EmployeePickerOption
} from '@/components/employee-picker/employee-picker-dialog';
const departments = [
  { value: 'design', label: '设计部' },
  { value: 'sales', label: '销售部' }
];
const employees = [
  { employeeId: 1, employeeNo: 'E001', employeeName: '林悦', departmentId: 'design' },
  { employeeId: 2, employeeNo: 'E002', employeeName: '陈晓', departmentId: 'sales' },
  { employeeId: 3, employeeNo: 'E003', employeeName: '周宁', departmentId: 'sales' }
];
export default function Employees() {
  const [query, setQuery] = useState<EmployeePickerQuery>({
    departmentId: null,
    keyword: ''
  });
  const candidates = employees.filter(
    (item) =>
      (!query.departmentId || item.departmentId === query.departmentId) &&
      (item.employeeName + item.employeeNo)
        .toLowerCase()
        .includes(query.keyword.trim().toLowerCase())
  );
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<EmployeePickerOption[]>([]);
  return (
    <div className='grid justify-items-center gap-4'>
      <Button onClick={() => setOpen(true)}>选择员工</Button>
      <div className='flex flex-wrap gap-2'>
        {value.map((item) => (
          <Badge key={item.employeeId} variant='secondary'>
            {item.employeeName}
          </Badge>
        ))}
      </div>
      <EmployeePickerDialog
        departments={departments}
        employees={candidates}
        onQueryChange={setQuery}
        open={open}
        onOpenChange={setOpen}
        value={value}
        onConfirm={setValue}
      />
    </div>
  );
}
