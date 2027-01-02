import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** 편집 화면과 거기서 뜨는 창의 버튼. 높이 40, 글자 15, 그림 18 */
export function EditorButton({
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, 'size'>) {
  return (
    <Button
      size="lg"
      className={cn(
        "px-4 text-[15px] [&_svg:not([class*='size-'])]:size-4.5",
        className
      )}
      {...props}
    />
  );
}
