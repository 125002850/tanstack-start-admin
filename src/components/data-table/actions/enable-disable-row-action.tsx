import { Icons } from '@/components/icons';
import type { DataTableRowAction } from './types';

const enableIcon = <Icons.enable className='size-4' />;
const disableIcon = <Icons.disable className='size-4' />;

export function createEnableDisableRowAction<TData>(
  isEnabled: (row: TData) => boolean
): Pick<DataTableRowAction<TData>, 'label' | 'getLabel' | 'icon'> {
  return {
    label: '切换状态',
    getLabel: (row) => (isEnabled(row) ? '停用' : '启用'),
    icon: (row) => (isEnabled(row) ? disableIcon : enableIcon)
  };
}
