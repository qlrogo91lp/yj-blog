'use client';

import { useTimeline } from '../../_hooks/useTimeline';
import { RoundWatch } from '../_components/round-watch';
import { heroSteps, heroStillIndex } from '../_utils/golf-motion';

type Props = {
  label: string;
  className?: string;
};

const durations = heroSteps.map(({ seconds }) => seconds);

/** 첫 화면의 워치. 링을 누를 때마다 한 칸씩 찬다. */
export function HeroWatchAction({ label, className }: Props) {
  const { ref, step } = useTimeline<HTMLDivElement>({
    durations,
    startIndex: heroStillIndex,
  });

  return (
    <div ref={ref} data-testid="hero-watch" className={className}>
      <RoundWatch
        label={label}
        steps={heroSteps}
        step={step}
        stillIndex={heroStillIndex}
        pageCount={3}
        sizes="(min-width: 1024px) 440px, 290px"
        isEager
      />
    </div>
  );
}
