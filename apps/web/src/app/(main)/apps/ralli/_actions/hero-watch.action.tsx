'use client';

import { TapDot } from '../../_components/tap-dot';
import { WatchFrame } from '../../_components/watch-frame';
import { useTimeline } from '../../_hooks/useTimeline';
import { ScoreScreen } from '../_components/score-screen';
import { type Side, rallySteps, rallyStillIndex } from '../_utils/ralli-motion';

type Props = {
  label: string;
  className?: string;
};

const durations = rallySteps.map(({ seconds }) => seconds);

const tapClassNames: Record<Side, string> = {
  me: 'top-258 left-64 size-82',
  opp: 'top-258 right-64 size-82',
};

/** 첫 화면의 워치. 화면을 톡톡 누르면 점수가 오른다. */
export function HeroWatchAction({ label, className }: Props) {
  const { ref, step } = useTimeline<HTMLDivElement>({
    durations,
    startIndex: rallyStillIndex,
  });
  const { me, opp, games } = rallySteps[step ?? rallyStillIndex];
  // 누른 자리는 점수가 바뀐 뒤에 사라지므로 바로 앞 단계의 것도 함께 둔다
  const visibleSteps =
    step === null
      ? []
      : [(step + rallySteps.length - 1) % rallySteps.length, step];

  return (
    <div ref={ref} role="img" aria-label={label} className={className}>
      <WatchFrame
        isEager
        className="w-full"
        sizes="(min-width: 1024px) 430px, 270px"
      >
        <ScoreScreen
          me={me}
          opp={opp}
          games={games}
          tap={visibleSteps.map((index) => {
            const { tap, seconds } = rallySteps[index];
            return (
              tap && (
                <TapDot
                  key={index}
                  seconds={seconds}
                  className={tapClassNames[tap]}
                />
              )
            );
          })}
        />
      </WatchFrame>
    </div>
  );
}
