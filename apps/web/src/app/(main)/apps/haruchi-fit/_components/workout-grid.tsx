import { cn } from '@/lib/utils';

const shadeClassNames = [
  'bg-haruchi-empty',
  'bg-haruchi-shade-1',
  'bg-haruchi-shade-2',
  'bg-haruchi-shade-3',
  'bg-haruchi-shade-4',
];

type Props = {
  label: string;
  /** 하루에 하나씩, 0(빈 칸)~4(가장 진함). 마지막 값이 오늘이다. */
  levels: number[];
  /** 달 이름과 그 달이 시작하는 주(1부터) */
  months: { label: string; week: number }[];
  className?: string;
};

/** 주를 왼쪽에서 오른쪽으로, 요일을 위에서 아래로 놓는다. */
export function WorkoutGrid({ label, levels, months, className }: Props) {
  const weekCount = Math.ceil(levels.length / 7);
  const columns = {
    gridTemplateColumns: `repeat(${weekCount}, minmax(0, 1fr))`,
  };

  return (
    <div role="img" aria-label={label} className={className}>
      <div
        className="mb-2 grid gap-2 text-xs text-haruchi-muted lg:mb-3 lg:gap-2.5 lg:text-sm"
        style={columns}
      >
        {months.map((month) => (
          <span key={month.label} style={{ gridColumn: month.week }}>
            {month.label}
          </span>
        ))}
      </div>
      <div
        className="grid grid-flow-col grid-rows-7 gap-2 lg:gap-2.5"
        style={columns}
      >
        {levels.map((level, index) => {
          const isToday = index === levels.length - 1;
          return (
            <span
              key={index}
              data-level={level}
              data-today={isToday || undefined}
              className={cn(
                'aspect-square rounded-[22%]',
                shadeClassNames[level],
                level > 0 && !isToday && 'haruchi-cell',
                isToday &&
                  'haruchi-cell-today outline-2 outline-white outline-solid'
              )}
              style={
                level > 0 && !isToday
                  ? { animationDelay: `${200 + index * 24}ms` }
                  : undefined
              }
            />
          );
        })}
        <span className="justify-self-center text-xs leading-none font-semibold whitespace-nowrap lg:mt-1 lg:text-sm">
          Today
        </span>
      </div>
    </div>
  );
}
