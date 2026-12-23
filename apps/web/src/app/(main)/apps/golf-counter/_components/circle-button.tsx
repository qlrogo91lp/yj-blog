import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  children: ReactNode;
  className: string;
};

/** 앱의 동그란 버튼 */
export function CircleButton({ children, className }: Props) {
  return (
    <span
      className={cn(
        'absolute grid size-72 place-items-center rounded-full bg-[#27282a] text-white/85',
        className
      )}
    >
      {children}
    </span>
  );
}
