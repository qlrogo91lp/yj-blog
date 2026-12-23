'use client';

import { cn } from '@/lib/utils';
import { PointList } from '../../_components/point-list';
import { useTimeline } from '../../_hooks/useTimeline';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { RoundWatch } from '../_components/round-watch';
import { golfCount } from '../_utils/golf-counter-content';
import { countSteps, countStillIndex } from '../_utils/golf-motion';
import { bodyClassName, markerClassName } from '../_utils/golf-styles';

const durations = countSteps.map(({ seconds }) => seconds);

export function CountArea() {
  const { heading, body, points, label } = golfCount;
  const { ref, step } = useTimeline<HTMLDivElement>({
    durations,
    startIndex: countStillIndex,
  });
  const activePoint = step === null ? null : countSteps[step].point;

  return (
    <section
      className={cn(
        wrapClassName,
        'flex flex-col gap-10 py-18 lg:flex-row-reverse lg:items-center lg:justify-end lg:gap-12 lg:pt-20 lg:pb-30 xl:gap-22.5'
      )}
    >
      <div className="lg:max-w-140">
        <h2 className={headingClassName}>{heading}</h2>
        <p className={bodyClassName}>{body}</p>
        <PointList
          points={points}
          markerClassName={markerClassName}
          className="mt-7"
          itemClassNames={points.map((_, index) =>
            cn(
              'transition-colors duration-250',
              activePoint !== null && 'text-golf-muted',
              activePoint === index && 'text-golf-green'
            )
          )}
        />
      </div>
      <div
        ref={ref}
        data-testid="count-watch"
        className="w-full max-w-73 flex-none self-center lg:w-110 lg:max-w-none"
      >
        <RoundWatch
          label={label}
          steps={countSteps}
          step={step}
          stillIndex={countStillIndex}
          pageCount={2}
          sizes="(min-width: 1024px) 440px, 292px"
        />
      </div>
    </section>
  );
}
