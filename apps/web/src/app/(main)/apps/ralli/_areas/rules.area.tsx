'use client';

import { cn } from '@/lib/utils';
import { PhoneFrame } from '../../_components/phone-frame';
import { PointList } from '../../_components/point-list';
import { TapDot } from '../../_components/tap-dot';
import { useTimeline } from '../../_hooks/useTimeline';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { NewMatchScreen } from '../_components/new-match-screen';
import { ralliRules } from '../_utils/ralli-content';
import {
  type FormatTarget,
  formatSteps,
  formatStillIndex,
} from '../_utils/ralli-motion';
import { bodyClassName, markerClassName } from '../_utils/ralli-styles';

const durations = formatSteps.map(({ seconds }) => seconds);

/** 누르는 자리의 가운데와, 손가락이 다가오기 시작하는 앞자리에서의 거리 */
const taps: Record<
  FormatTarget,
  { className: string; from: { x: number; y: number } }
> = {
  games: { className: 'top-413 left-219', from: { x: 0, y: 0 } },
  noAd: { className: 'top-466 left-322', from: { x: -103, y: -53 } },
  matchTiebreak: { className: 'top-570 left-322', from: { x: 0, y: -104 } },
  bestOfThree: { className: 'top-303 left-175', from: { x: 147, y: 267 } },
};

const spacing = (value: number) => `calc(${value} * var(--spacing))`;

export function RulesArea() {
  const { heading, body, points, label } = ralliRules;
  const { ref, step } = useTimeline<HTMLDivElement>({
    durations,
    startIndex: formatStillIndex,
  });
  const state = formatSteps[step ?? formatStillIndex];
  const activePoint = step === null ? null : state.point;
  const visibleSteps =
    step === null
      ? []
      : [(step + formatSteps.length - 1) % formatSteps.length, step];

  return (
    <section
      className={cn(
        wrapClassName,
        'flex flex-col gap-16.5 py-18 lg:flex-row-reverse lg:items-center lg:justify-end lg:gap-20 lg:pt-27.5 lg:pb-30 xl:gap-27.5 xl:pl-20'
      )}
    >
      <div className="lg:max-w-135">
        <h2 className={headingClassName}>{heading}</h2>
        <p className={bodyClassName}>{body}</p>
        <PointList
          points={points}
          markerClassName={markerClassName}
          className="mt-7"
          itemClassNames={points.map((_, index) =>
            cn(
              'transition-colors duration-250',
              activePoint !== null && 'text-ralli-muted',
              activePoint === index && 'text-ralli-lime'
            )
          )}
        />
      </div>
      <div
        ref={ref}
        role="img"
        aria-label={label}
        className="w-62.5 flex-none self-center lg:w-77.5"
      >
        <PhoneFrame className="w-full" screenClassName="bg-black">
          <NewMatchScreen
            {...state}
            tap={visibleSteps.map((index) => {
              const { tap, seconds } = formatSteps[index];
              if (!tap) return null;
              const { className, from } = taps[tap];
              return (
                <TapDot
                  key={index}
                  seconds={seconds}
                  className={cn('size-52', className)}
                  from={{ x: spacing(from.x), y: spacing(from.y) }}
                />
              );
            })}
          />
        </PhoneFrame>
      </div>
    </section>
  );
}
