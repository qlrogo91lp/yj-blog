'use client';

import { useMotionValue } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ScrollWatchAction } from '../../_actions/scroll-watch.action';
import { useIsMobile } from '../../_hooks/useIsMobile';
import { useSectionProgress } from '../../_hooks/useSectionProgress';
import { TimeBarAction } from '../_actions/time-bar.action';
import { PointList } from '../_components/point-list';
import { haruchiFitWatch } from '../_utils/haruchi-fit-content';
import {
  bodyClassName,
  headingClassName,
  wrapClassName,
} from '../_utils/haruchi-fit-styles';

/** Lift / Cardio 화면이 다 올라온 지점. 멈춘 그림으로 이 장면을 쓴다. */
const stillWatchPoint = 0.5;

/**
 * 화면을 고정하고 스크롤로 워치와 시간 막대를 움직인다.
 * 껍데기 높이에서 화면 높이를 뺀 만큼(모바일 1170px, PC 1550px)이 움직임의 길이다.
 *
 * "움직임 줄이기"를 켰거나 화면이 낮아 한 번에 다 담을 수 없으면 고정하지 않는다.
 */
export function WatchArea() {
  const { heading, body, label, screens, lift, cardio, points } =
    haruchiFitWatch;
  const { ref, progress, isStatic: isReduced } = useSectionProgress();
  const isShort = useIsMobile('(max-height: 559px)');
  const isStatic = isReduced || isShort;
  const stillWatch = useMotionValue(stillWatchPoint);
  const stillBar = useMotionValue(1);

  return (
    <section className="bg-haruchi-raised">
      <div
        ref={ref}
        data-testid="watch-pin"
        data-static={isStatic}
        className={cn(
          'relative',
          !isStatic && 'h-[calc(100svh+1170px)] lg:h-[calc(100svh+1550px)]'
        )}
      >
        {/* key를 바꿔 새로 그려야 움직이던 인라인 스타일이 남지 않는다 */}
        <div
          key={isStatic ? 'static' : 'scroll'}
          className={cn(
            isStatic
              ? 'pt-18 lg:py-27.5'
              : 'sticky top-14 flex h-[calc(100svh-3.5rem)] flex-col justify-center'
          )}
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
                progress={isStatic ? stillWatch : progress}
                sizes="(min-width: 1024px) 420px, 292px"
                className={cn(
                  'mx-auto mt-5.5 lg:mt-0',
                  isStatic
                    ? 'w-73 lg:w-full lg:max-w-105'
                    : 'w-[min(100%,292px,calc((100svh-360px)*0.82))] lg:w-[min(100%,420px,calc((100svh-246px)*0.82))]'
                )}
              />
              <PointList points={points} className="hidden pl-5 lg:flex" />
            </div>
            <div className="mt-6.5 lg:mt-11">
              <TimeBarAction
                lift={lift}
                cardio={cardio}
                progress={isStatic ? stillBar : progress}
              />
            </div>
          </div>
        </div>
      </div>
      <div className={cn(wrapClassName, 'pt-5.5 pb-18 lg:hidden')}>
        <PointList points={points} />
      </div>
    </section>
  );
}
