import { cn } from '@/lib/utils';
import type { HoleState } from '../_utils/golf-motion';
import { CircleButton } from './circle-button';
import { ChevronIcon } from './watch-icons';

type Props = {
  hole: HoleState;
  /** 이 홀의 파를 누른 순간 */
  isPicked: boolean;
};

const options = [
  { par: 3, className: 'top-191' },
  { par: 4, className: 'top-295' },
  { par: 5, className: 'top-399' },
];

/** 워치의 파 고르기 화면. `WatchCanvas` 안에 그린다. */
export function ParScreen({ hole, isPicked }: Props) {
  return (
    <div data-testid="par-screen" className="absolute inset-0">
      <CircleButton className="top-95 left-20">
        <ChevronIcon direction="left" className="size-28" />
      </CircleButton>
      <span className="absolute top-117 left-112 text-[calc(29*var(--spacing))] font-semibold tracking-[-0.01em] text-[#8e8e93]">
        Hole {hole.number}
      </span>
      {options.map(({ par, className }) => (
        <span
          key={par}
          className={cn(
            'golf-rounded absolute inset-x-12 grid h-92 place-items-center rounded-[calc(24*var(--spacing))] text-[calc(40*var(--spacing))] font-bold transition-colors duration-100',
            isPicked && par === hole.par ? 'bg-[#29b24b]' : 'bg-[#2f3033]',
            className
          )}
        >
          Par {par}
        </span>
      ))}
    </div>
  );
}
