import { cn } from '@/lib/utils';

type Props = {
  points: string[];
  /** 있으면 첫 항목으로 4단계 색과 함께 보인다. */
  shades?: string;
  className?: string;
};

export function PointList({ points, shades, className }: Props) {
  return (
    <ul className={cn('flex flex-col gap-3.5 text-[17px]', className)}>
      {shades && (
        <li className="flex items-center gap-2.5 lg:gap-3.5">
          <span aria-hidden="true" className="flex gap-1.25">
            <span className="size-5 rounded-[22%] bg-haruchi-shade-1 lg:size-6" />
            <span className="size-5 rounded-[22%] bg-haruchi-shade-2 lg:size-6" />
            <span className="size-5 rounded-[22%] bg-haruchi-shade-3 lg:size-6" />
            <span className="size-5 rounded-[22%] bg-haruchi-shade-4 lg:size-6" />
          </span>
          {shades}
        </li>
      )}
      {points.map((point) => (
        <li
          key={point}
          className="relative pl-6.5 before:absolute before:top-1.75 before:left-0 before:size-3 before:rounded-[3px] before:bg-haruchi-orange"
        >
          {point}
        </li>
      ))}
    </ul>
  );
}
