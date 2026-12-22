'use client';

import { Fragment } from 'react';
import { type MotionValue, motion, useTransform } from 'framer-motion';
import { cn } from '@/lib/utils';
import { WatchFrame, WatchScreen } from '../_components/watch-frame';
import type { AppImage } from '../_utils/app-image';

/** 화면 이미지 안의 한 영역. 값은 이미지 크기에 대한 %다. */
export type ScreenArea = {
  top: number;
  left: number;
  width: number;
  height: number;
};

export type ScrollWatchScreens = {
  /** 처음 보이는 화면 */
  from: AppImage;
  /** 크라운을 돌리면 아래에서 올라오는 화면 */
  to: AppImage;
  /** `to`에서 버튼을 누른 뒤의 화면 */
  toggled: AppImage;
  /** 화면이 넘어가도 제자리에 있는 것 (시계, 페이지 점) */
  pinnedAreas: ScreenArea[];
  /** 누르는 자리의 가운데 */
  tap: { top: number; left: number };
};

type Props = {
  /** 움직임 전체를 설명하는 글. 안쪽 그림은 따로 읽지 않는다. */
  label: string;
  screens: ScrollWatchScreens;
  /** 고정 구간의 진행(0~1) */
  progress: MotionValue<number>;
  className?: string;
  sizes: string;
};

function clipOf({ top, left, width, height }: ScreenArea): string {
  return `inset(${top}% ${100 - left - width}% ${100 - top - height}% ${left}%)`;
}

function areaStyle({ top, left, width, height }: ScreenArea) {
  return {
    top: `${top}%`,
    left: `${left}%`,
    width: `${width}%`,
    height: `${height}%`,
  };
}

/**
 * 빈 워치 틀 위에 화면 세 장과 크라운을 겹치고, 진행도에 따라 넘긴다.
 *
 * - 8~48% 크라운이 돌고 화면이 아래로 넘어간다
 * - 56~66% 버튼을 누르고 화면 색이 바뀐다
 * - 65~76% 손목 진동처럼 테두리가 퍼진다
 */
export function ScrollWatchAction({
  label,
  screens,
  progress,
  className,
  sizes,
}: Props) {
  const pageY = useTransform(progress, [0.08, 0.48], ['0%', '-100%']);
  const crownY = useTransform(progress, [0.04, 0.5], ['45%', '0%']);
  const hintOpacity = useTransform(progress, [0.42, 0.5], [1, 0]);
  const hintY = useTransform(progress, [0, 0.5], ['-25%', '44%']);
  const nextPinnedOpacity = useTransform(progress, [0.24, 0.32], [0, 1]);
  const tapOpacity = useTransform(
    progress,
    [0.56, 0.61, 0.65, 0.69],
    [0, 1, 1, 0]
  );
  const tapScale = useTransform(
    progress,
    [0.56, 0.61, 0.65, 0.69],
    [1.7, 1, 0.9, 1.3]
  );
  const toggledOpacity = useTransform(progress, [0.63, 0.66], [0, 1]);
  const pulseOpacity = useTransform(progress, [0.65, 0.68, 0.76], [0, 0.9, 0]);
  const pulseScale = useTransform(
    progress,
    [0.65, 0.68, 0.76],
    [1, 1.02, 1.12]
  );

  const { from, to, toggled, pinnedAreas, tap } = screens;
  const decorative = (image: AppImage) => ({ ...image, alt: '' });
  const covers = pinnedAreas.map((area) => (
    <span
      key={`${area.top}-${area.left}`}
      className="absolute bg-black"
      style={areaStyle(area)}
    />
  ));

  return (
    <div role="img" aria-label={label} className={cn('relative', className)}>
      <motion.div
        aria-hidden="true"
        data-testid="watch-pulse"
        className="absolute inset-y-[12%] right-[4%] left-[9%] rounded-[32%] border-3 border-[#0a93ff]"
        style={{ opacity: pulseOpacity, scale: pulseScale }}
      />
      <WatchFrame
        className="w-full"
        sizes={sizes}
        overlay={
          <>
            <div className="absolute top-[33.85%] left-[88.5%] h-[12.26%] w-[6.16%] overflow-hidden rounded-[30%/13%] after:absolute after:inset-0 after:bg-[linear-gradient(rgb(0_0_0/0.6),transparent_26%,rgb(255_255_255/0.22)_46%,transparent_74%,rgb(0_0_0/0.62))]">
              <motion.div
                data-testid="watch-crown"
                className="absolute inset-x-0 top-[-206%] h-[412.7%] bg-[url(/apps/watch-crown.png)] bg-size-[100%_5%]"
                style={{ y: crownY }}
              />
            </div>
            <motion.svg
              viewBox="0 0 14 30"
              fill="none"
              stroke="#ff9500"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="absolute top-[36.6%] left-[96.2%] w-[3.55%]"
              style={{ opacity: hintOpacity, y: hintY }}
            >
              <path d="M2 5l5 5 5-5M2 17l5 5 5-5" />
            </motion.svg>
          </>
        }
      >
        <motion.div
          data-testid="watch-pages"
          className="absolute inset-0"
          style={{ y: pageY }}
        >
          <WatchScreen image={decorative(from)} sizes={sizes}>
            {covers}
          </WatchScreen>
          <WatchScreen image={decorative(to)} sizes={sizes}>
            <motion.div
              data-testid="watch-toggled"
              className="absolute inset-0"
              style={{ opacity: toggledOpacity }}
            >
              <WatchScreen image={decorative(toggled)} sizes={sizes} />
            </motion.div>
            {covers}
            <motion.span
              className="absolute -mt-[8.65%] -ml-[8.65%] aspect-square w-[17.3%] rounded-full bg-white/55"
              style={{
                top: `${tap.top}%`,
                left: `${tap.left}%`,
                opacity: tapOpacity,
                scale: tapScale,
              }}
            />
          </WatchScreen>
        </motion.div>

        <div className="absolute inset-0 mix-blend-lighten">
          {pinnedAreas.map((area) => (
            <Fragment key={`${area.top}-${area.left}`}>
              <div className="absolute inset-0">
                <WatchScreen
                  image={decorative(from)}
                  sizes={sizes}
                  clipPath={clipOf(area)}
                />
              </div>
              <motion.div
                className="absolute inset-0"
                style={{ opacity: nextPinnedOpacity }}
              >
                <WatchScreen
                  image={decorative(to)}
                  sizes={sizes}
                  clipPath={clipOf(area)}
                />
              </motion.div>
            </Fragment>
          ))}
        </div>
      </WatchFrame>
    </div>
  );
}
