import type { ComponentProps } from 'react';
import { Toggle } from '@/components/ui/toggle';
import { cn } from '@/lib/utils';

/** 도구줄의 칸. 높이 40, 그림 20. 공용 Toggle은 그림을 16으로 고정해 size 속성이 듣지 않는다 */
export function EditorToggle({
  className,
  ...props
}: Omit<ComponentProps<typeof Toggle>, 'size'>) {
  return (
    <Toggle
      size="lg"
      className={cn("[&_svg:not([class*='size-'])]:size-5", className)}
      {...props}
    />
  );
}
