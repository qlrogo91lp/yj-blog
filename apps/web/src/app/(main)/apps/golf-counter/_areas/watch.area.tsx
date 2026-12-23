'use client';

import { useMotionValue } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  ScrollWatchAction,
  type ScrollWatchScreens,
} from '../../_actions/scroll-watch.action';
import { PointList } from '../../_components/point-list';
import { usePinnedSection } from '../../_hooks/usePinnedSection';
import { headingClassName, wrapClassName } from '../../_utils/landing-styles';
import { ScreenNamesAction } from '../_actions/screen-names.action';
import { CounterScreen } from '../_components/counter-screen';
import { WatchCanvas } from '../_components/watch-canvas';
import { golfScreens, golfWatch } from '../_utils/golf-counter-content';
import {
  heroSteps,
  heroStillIndex,
  scorecardTurns,
} from '../_utils/golf-motion';
import { bodyClassName, markerClassName } from '../_utils/golf-styles';

/** 1–9홀 화면에 멈춰 있는 지점. 멈춘 그림으로 이 장면을 쓴다. */
const stillPoint = 0.47;

const screens: ScrollWatchScreens = {
  pages: [
    {
      id: 'counter',
      content: (
        <WatchCanvas>
          <CounterScreen hole={heroSteps[heroStillIndex].hole} pageCount={3} />
        </WatchCanvas>
      ),
    },
    { image: golfScreens.scorecardFront, turn: scorecardTurns[0] },
    { image: golfScreens.scorecardBack, turn: scorecardTurns[1] },
  ],
  // 시계, 오른쪽 점, 아래쪽 점
  pinnedAreas: [
    { top: 7.5, left: 74, width: 20, height: 6.5 },
    { top: 28.5, left: 94, width: 6, height: 9.5 },
    { top: 96, left: 40, width: 20, height: 4 },
  ],
  // 넘어가는 화면이 시계, 아래쪽 점과 겹치지 않게 위아래를 검게 흐린다
  shade: (
    <>
      <span className="absolute inset-x-0 top-0 h-1/5 bg-linear-to-b from-black from-75% to-transparent" />
      <span className="absolute inset-x-0 bottom-0 h-[7%] bg-linear-to-t from-black from-65% to-transparent" />
    </>
  ),
};

/**
 * 화면을 고정하고 스크롤로 타수 화면에서 스코어카드 두 장으로 넘긴다.
 * 껍데기 높이에서 화면 높이를 뺀 만큼(모바일 1470px, PC 1900px)이 움직임의 길이다.
 */
export function WatchArea() {
  const { heading, body, label, points, screenNames } = golfWatch;
  const { ref, progress, isStatic } = usePinnedSection();
  const still = useMotionValue(stillPoint);
  const current = isStatic ? still : progress;

  return (
    <section className="bg-golf-raised">
      <div
        ref={ref}
        data-testid="watch-pin"
        data-static={isStatic}
        className="relative pinned:h-[calc(100svh+1470px)] lg:pinned:h-[calc(100svh+1900px)]"
      >
        {/* key를 바꿔 새로 그려야 움직이던 인라인 스타일이 남지 않는다 */}
        <div
          key={isStatic ? 'static' : 'scroll'}
          className="pt-18 lg:py-27.5 pinned:sticky pinned:top-14 pinned:flex pinned:h-[calc(100svh-3.5rem)] pinned:flex-col pinned:justify-center pinned:py-0 lg:pinned:py-0"
        >
          <div className={wrapClassName}>
            <div className="lg:grid lg:grid-cols-[404fr_414fr_284fr] lg:items-center lg:gap-2">
              <div>
                <h2 className={headingClassName}>{heading}</h2>
                <p className={bodyClassName}>{body}</p>
              </div>
              <ScrollWatchAction
                label={label}
                screens={screens}
                progress={current}
                hintColor="#34c759"
                sizes="(min-width: 1024px) 420px, 292px"
                className="mx-auto mt-5.5 w-73 max-w-full lg:mt-0 lg:w-full lg:max-w-105 pinned:w-[min(100%,292px,calc((100svh-360px)*0.82))] lg:pinned:w-[min(100%,420px,calc((100svh-246px)*0.82))]"
              />
              <PointList
                points={points}
                markerClassName={markerClassName}
                className="hidden pl-5 lg:flex"
              />
            </div>
            <div className="mt-6.5 lg:mt-11">
              <ScreenNamesAction
                names={screenNames}
                turns={scorecardTurns}
                progress={current}
              />
            </div>
          </div>
        </div>
      </div>
      <div className={cn(wrapClassName, 'pt-5.5 pb-18 lg:hidden')}>
        <PointList points={points} markerClassName={markerClassName} />
      </div>
    </section>
  );
}
