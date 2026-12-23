'use client';

import { type MotionValue, motion, useTransform } from 'framer-motion';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CrownTurn } from '../../_utils/crown-motion';
import { crownTurns } from '../_utils/ralli-motion';

type Direction = CrownTurn['direction'];
type Guide = { direction: string; result: string };

type GuideItemProps = {
  direction: Direction;
  guide: Guide;
  progress: MotionValue<number>;
};

const looks: Record<
  Direction,
  { icon: typeof ChevronUp; color: string; off: string; on: string }
> = {
  up: {
    icon: ChevronUp,
    color: '#30d158',
    off: 'bg-[#0d2a17]',
    on: 'bg-ralli-me',
  },
  down: {
    icon: ChevronDown,
    color: '#ff9230',
    off: 'bg-[#2f1d0c]',
    on: 'bg-ralli-opp',
  },
};

const litColor = '#07100b';

function GuideItem({ direction, guide, progress }: GuideItemProps) {
  const { icon: Icon, color, off, on } = looks[direction];
  const ranges = crownTurns
    .filter((turn) => turn.direction === direction)
    .map(({ range }) => range);
  const stops = ranges.flatMap(([start, end]) => [
    start,
    start + 0.015,
    end + 0.01,
    end + 0.016,
  ]);
  const opacity = useTransform(
    progress,
    stops,
    ranges.flatMap(() => [0, 1, 1, 0])
  );
  const textColor = useTransform(
    progress,
    stops,
    ranges.flatMap(() => [color, litColor, litColor, color])
  );

  return (
    <motion.div
      className={cn(
        'relative isolate flex h-13.5 items-center justify-center gap-1.25 overflow-hidden rounded-[14px] text-[13px] whitespace-nowrap max-[359px]:gap-0.5 max-[359px]:text-[11px] lg:h-16.5 lg:gap-2.5 lg:rounded-[18px] lg:text-xl',
        off
      )}
      style={{ color: textColor }}
    >
      <motion.span
        aria-hidden="true"
        data-testid={`guide-${direction}`}
        className={cn('absolute inset-0 -z-1', on)}
        style={{ opacity }}
      />
      <Icon
        aria-hidden="true"
        size={22}
        strokeWidth={2.8}
        className="max-lg:size-3.75"
      />
      <strong className="text-sm max-[359px]:text-xs lg:text-xl">
        {guide.direction}
      </strong>{' '}
      {guide.result}
    </motion.div>
  );
}

type Props = {
  guides: Record<Direction, Guide>;
  progress: MotionValue<number>;
};

/** 크라운을 어느 쪽으로 돌리면 누구 점수인지. 돌리는 동안 그쪽이 켜진다. */
export function CrownGuideAction({ guides, progress }: Props) {
  return (
    <div className="grid grid-cols-[0.78fr_1fr] gap-2 lg:grid-cols-2 lg:gap-3">
      <GuideItem direction="up" guide={guides.up} progress={progress} />
      <GuideItem direction="down" guide={guides.down} progress={progress} />
    </div>
  );
}
