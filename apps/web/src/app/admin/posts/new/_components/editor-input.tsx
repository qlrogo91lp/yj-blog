import type { ComponentProps } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** 편집 화면과 거기서 뜨는 창의 입력칸. 버튼과 높이, 글자를 맞춘다 */
export function EditorInput({
  className,
  ...props
}: ComponentProps<typeof Input>) {
  return (
    <Input
      className={cn('h-10 text-[15px] md:text-[15px]', className)}
      {...props}
    />
  );
}
