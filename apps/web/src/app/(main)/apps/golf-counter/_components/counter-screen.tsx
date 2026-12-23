import { cn } from '@/lib/utils';
import { PopValue } from '../../_components/pop-value';
import { type HoleState, roundScore } from '../_utils/golf-motion';
import { CircleButton } from './circle-button';
import { StrokeRing } from './stroke-ring';
import { ChevronIcon, FlagIcon, GolferIcon, UndoIcon } from './watch-icons';

type Props = {
  hole: HoleState;
  /** 크라운으로 넘기는 화면 수. 오른쪽 점으로 보인다. */
  pageCount: number;
};

/** 워치의 타수 화면. `WatchCanvas` 안에 그린다. */
export function CounterScreen({ hole, pageCount }: Props) {
  const { strokes, total, overPar } = roundScore(hole);
  const isPutting = hole.mode === 'putt';

  return (
    <div data-testid="counter-screen" className="absolute inset-0">
      <CircleButton className="top-109 left-28">
        <span className="absolute inset-x-0 top-7 text-center text-[calc(19.2*var(--spacing))] font-medium text-[#8e8e93]">
          Par
        </span>
        <span className="absolute inset-x-0 top-32 text-center text-[calc(32*var(--spacing))] font-semibold text-white">
          {hole.par}
        </span>
      </CircleButton>
      <span
        data-testid="counter-title"
        className="golf-rounded absolute inset-x-100 top-131 text-center text-[calc(29*var(--spacing))] font-semibold tracking-[-0.01em] whitespace-nowrap"
      >
        Hole {hole.number} · {total}
      </span>
      <CircleButton
        className={cn(
          'top-109 right-28 shadow-[inset_0_0_0_calc(2*var(--spacing))_currentColor]',
          isPutting ? 'bg-[#2e1a09]' : 'bg-[#09260f]',
          isPutting
            ? 'text-[color-mix(in_srgb,var(--color-golf-putt)_74%,black)]'
            : 'text-[color-mix(in_srgb,var(--color-golf-swing)_74%,black)]'
        )}
      >
        {isPutting ? (
          <FlagIcon className="w-24 text-golf-putt" />
        ) : (
          <GolferIcon className="size-38 text-golf-swing" />
        )}
      </CircleButton>

      <StrokeRing par={hole.par} swings={hole.swings} putts={hole.putts} />
      <PopValue
        value={strokes}
        className="golf-rounded absolute inset-x-150 top-253 h-80 text-[calc(80*var(--spacing))] font-semibold"
      />
      <span className="golf-rounded absolute inset-x-150 top-343 text-center text-[calc(26*var(--spacing))] font-medium text-[#8e8e93]">
        {overPar}
      </span>

      <CircleButton className="top-271 left-12">
        <ChevronIcon direction="left" className="size-28" />
      </CircleButton>
      <CircleButton className="top-271 right-12">
        <ChevronIcon direction="right" className="size-28" />
      </CircleButton>
      {strokes > 0 && (
        <CircleButton className="top-401 right-28 transition-[opacity,scale] duration-200 motion-safe:starting:scale-70 motion-safe:starting:opacity-0">
          <span data-testid="counter-undo">
            <UndoIcon className="size-28" />
          </span>
        </CircleButton>
      )}

      <span className="absolute top-171 right-4 flex -translate-y-1/2 flex-col gap-4">
        {Array.from({ length: pageCount }, (_, i) => (
          <span
            key={i}
            className={cn(
              'size-12 rounded-full',
              i === 0 ? 'bg-white' : 'bg-[#5c5c5c]'
            )}
          />
        ))}
      </span>
    </div>
  );
}
