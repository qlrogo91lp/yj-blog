'use client';

import { useState } from 'react';
import {
  type MotionValue,
  motion,
  useMotionValueEvent,
  useTransform,
} from 'framer-motion';
import { cn } from '@/lib/utils';
import { ScrollWatchValueAction } from '../../_actions/scroll-watch.action';
import { ScoreScreen } from '../_components/score-screen';
import { type Side, crownTurns, scoreAt } from '../_utils/ralli-motion';

type FlashProps = {
  side: Side;
  progress: MotionValue<number>;
};

const flashClassNames: Record<Side, string> = {
  me: 'left-0 bg-[#14602a]',
  opp: 'right-0 bg-[#74400f]',
};

/** 점수가 오를 때 그쪽 반쪽 화면이 잠깐 밝아진다. */
function Flash({ side, progress }: FlashProps) {
  const points = crownTurns.filter(
    ({ direction }) => (direction === 'up' ? 'me' : 'opp') === side
  );
  const opacity = useTransform(
    progress,
    points.flatMap(({ scoredAt }) => [
      scoredAt - 0.03,
      scoredAt + 0.01,
      scoredAt + 0.07,
    ]),
    points.flatMap(() => [0, 1, 0])
  );

  return (
    <motion.span
      data-testid={`flash-${side}`}
      className={cn('absolute inset-y-0 w-1/2', flashClassNames[side])}
      style={{ opacity }}
    />
  );
}

type Props = {
  label: string;
  progress: MotionValue<number>;
  className?: string;
};

/** 크라운을 돌리면 점수가 바뀌는 워치. 점수는 진행도만 보고 정한다. */
export function CrownScoreAction({ label, progress, className }: Props) {
  const [score, setScore] = useState(() => scoreAt(progress.get()));

  // `scoreAt`이 늘 같은 객체를 돌려주므로 점수가 바뀔 때만 다시 그린다
  useMotionValueEvent(progress, 'change', (value) => setScore(scoreAt(value)));

  return (
    <ScrollWatchValueAction
      label={label}
      turns={crownTurns}
      hintColors={{ up: '#30d158', down: '#ff9230' }}
      progress={progress}
      sizes="(min-width: 1024px) 420px, 292px"
      className={className}
    >
      <ScoreScreen
        {...score}
        flash={
          <>
            <Flash side="me" progress={progress} />
            <Flash side="opp" progress={progress} />
          </>
        }
      />
    </ScrollWatchValueAction>
  );
}
