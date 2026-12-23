import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Props = {
  points: string[];
  /** 있으면 첫 항목으로 보인다. */
  lead?: ReactNode;
  className?: string;
  /** 항목 앞 표시의 모양과 색. 예: `before:bg-haruchi-orange` */
  markerClassName: string;
  /** 항목마다 따로 줄 모양. `points`와 순서가 같다. */
  itemClassNames?: (string | undefined)[];
};

export function PointList({
  points,
  lead,
  className,
  markerClassName,
  itemClassNames,
}: Props) {
  return (
    <ul className={cn('flex flex-col gap-3.5 text-[17px]', className)}>
      {lead}
      {points.map((point, index) => (
        <li
          key={point}
          className={cn(
            'relative pl-6.5 before:absolute before:top-1.75 before:left-0 before:size-3 before:rounded-[3px]',
            markerClassName,
            itemClassNames?.[index]
          )}
        >
          {point}
        </li>
      ))}
    </ul>
  );
}
