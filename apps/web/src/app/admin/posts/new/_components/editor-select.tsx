import type { ComponentProps } from 'react';
import { SelectItem, SelectTrigger } from '@/components/ui/select';
import { cn } from '@/lib/utils';

/** 편집 화면의 셀렉트. 버튼과 높이, 글자를 맞춘다 */
export function EditorSelectTrigger({
  className,
  ...props
}: Omit<ComponentProps<typeof SelectTrigger>, 'size'>) {
  return (
    <SelectTrigger
      className={cn('text-[15px] data-[size=default]:h-10', className)}
      {...props}
    />
  );
}

export function EditorSelectItem({
  className,
  ...props
}: ComponentProps<typeof SelectItem>) {
  return (
    <SelectItem className={cn('py-2 text-[15px]', className)} {...props} />
  );
}
