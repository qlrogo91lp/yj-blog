'use client';

import type { ReactNode } from 'react';
import { type MotionValue, motion, useTransform } from 'framer-motion';
import { cn } from '@/lib/utils';
import { WatchFrame, WatchScreen } from '../_components/watch-frame';
import type { AppImage } from '../_utils/app-image';
import {
  type CrownTurn,
  type HintTracks,
  type MotionTrack,
  type ScrollRange,
  pageCrownTrack,
  pageHintTracks,
  pageTrack,
  turnCrownTrack,
  turnHintTracks,
} from '../_utils/crown-motion';

/** 화면 이미지 안의 한 영역. 값은 이미지 크기에 대한 %다. */
export type ScreenArea = {
  top: number;
  left: number;
  width: number;
  height: number;
};

/** 워치 화면 한 장. 스크린샷이거나, 바탕까지 칠해 화면 영역을 채우는 HTML이다. */
export type ScrollWatchPage =
  | { image: AppImage; id?: never; content?: never }
  | { id: string; content: ReactNode; image?: never };

/** 첫 장 뒤에 이어지는 장. `turn`은 이 장으로 넘어오는 구간이다. */
type TurnedPage = ScrollWatchPage & { turn: ScrollRange };

export type ScrollWatchScreens = {
  /** 위에서부터 차례로 보이는 화면. 둘째 장부터 넘어오는 구간을 함께 적는다. */
  pages: [ScrollWatchPage, TurnedPage, ...TurnedPage[]];
  /** 마지막 장에서 버튼을 누른 뒤의 화면과 누르는 자리의 가운데 */
  toggle?: {
    image: AppImage;
    tap: { top: number; left: number };
  };
  /** 화면이 넘어가도 제자리에 있는 것 (시계, 페이지 점) */
  pinnedAreas?: ScreenArea[];
  /** 넘어가는 화면 위, 제자리에 있는 것 아래에 깔 것 (위쪽을 흐리는 그늘 등) */
  shade?: ReactNode;
};

type WatchProps = {
  /** 움직임 전체를 설명하는 글. 안쪽 그림은 따로 읽지 않는다. */
  label: string;
  /** 고정 구간의 진행(0~1) */
  progress: MotionValue<number>;
  className?: string;
  sizes: string;
};

type CrownProps = {
  progress: MotionValue<number>;
  track: MotionTrack<string>;
};

type HintProps = {
  progress: MotionValue<number>;
  tracks: HintTracks;
  direction: CrownTurn['direction'];
  color: string;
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

function Crown({ progress, track }: CrownProps) {
  const y = useTransform(progress, track.input, track.output);

  return (
    <div className="absolute top-[33.85%] left-[88.5%] h-[12.26%] w-[6.16%] overflow-hidden rounded-[30%/13%] after:absolute after:inset-0 after:bg-[linear-gradient(rgb(0_0_0/0.6),transparent_26%,rgb(255_255_255/0.22)_46%,transparent_74%,rgb(0_0_0/0.62))]">
      <motion.div
        data-testid="watch-crown"
        className="absolute inset-x-0 top-[-206%] h-[412.7%] bg-[url(/apps/watch-crown.png)] bg-size-[100%_5%]"
        style={{ y }}
      />
    </div>
  );
}

/** 크라운 옆에서 돌리는 방향을 알려 주는 화살표 */
function CrownHint({ progress, tracks, direction, color }: HintProps) {
  const opacity = useTransform(
    progress,
    tracks.opacity.input,
    tracks.opacity.output
  );
  const y = useTransform(progress, tracks.y.input, tracks.y.output);

  return (
    <motion.svg
      data-testid={`watch-hint-${direction}`}
      viewBox="0 0 14 30"
      fill="none"
      stroke={color}
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="absolute top-[36.6%] left-[96.2%] w-[3.55%]"
      style={{ opacity, y }}
    >
      <path
        d={
          direction === 'down'
            ? 'M2 5l5 5 5-5M2 17l5 5 5-5'
            : 'M2 13l5-5 5 5M2 25l5-5 5 5'
        }
      />
    </motion.svg>
  );
}

type PageProps = {
  page: ScrollWatchPage;
  sizes: string;
  clipPath?: string;
  children?: ReactNode;
};

function PageScreen({ page, sizes, clipPath, children }: PageProps) {
  if (page.image) {
    return (
      <WatchScreen
        image={{ ...page.image, alt: '' }}
        sizes={sizes}
        clipPath={clipPath}
      >
        {children}
      </WatchScreen>
    );
  }

  return (
    <div className="relative size-full" style={{ clipPath }}>
      {page.content}
      {children}
    </div>
  );
}

type PinnedPageProps = {
  page: ScrollWatchPage;
  areas: ScreenArea[];
  sizes: string;
  progress: MotionValue<number>;
  /** 이 장으로 넘어오는 구간. 첫 장에는 없다. */
  turn?: ScrollRange;
};

/** 한 장에서 제자리에 있는 부분만 오려 낸 것. 반쯤 넘어왔을 때 앞 장 것 위에 나타난다. */
function PinnedPage({ page, areas, sizes, progress, turn }: PinnedPageProps) {
  const middle = turn ? (turn[0] + turn[1]) / 2 : 0;
  const fadeIn = useTransform(
    progress,
    [middle - 0.04, middle + 0.04],
    [turn ? 0 : 1, 1]
  );

  return (
    <motion.div className="absolute inset-0" style={{ opacity: fadeIn }}>
      {areas.map((area) => (
        <div key={`${area.top}-${area.left}`} className="absolute inset-0">
          <PageScreen page={page} sizes={sizes} clipPath={clipOf(area)} />
        </div>
      ))}
    </motion.div>
  );
}

const pulseRange = [0.65, 0.68, 0.76];
const tapRange = [0.56, 0.61, 0.65, 0.69];

type ScrollWatchProps = WatchProps & {
  screens: ScrollWatchScreens;
  /** 크라운 옆 화살표 색 */
  hintColor?: string;
};

/**
 * 화면 넘기기. 빈 워치 틀 위에 화면 여러 장과 크라운을 겹치고, 장마다 적힌 `turn` 구간에
 * 크라운이 돌며 다음 장이 아래에서 올라온다.
 *
 * `toggle`이 있으면 마지막 장에서 버튼까지 누른다.
 * - 56~66% 버튼을 누르고 화면 색이 바뀐다
 * - 65~76% 손목 진동처럼 테두리가 퍼진다
 */
export function ScrollWatchAction({
  label,
  screens,
  progress,
  className,
  sizes,
  hintColor = '#ff9500',
}: ScrollWatchProps) {
  const { pages, toggle, pinnedAreas = [], shade } = screens;
  const [, ...turnedPages] = pages;
  const turns = turnedPages.map(({ turn }) => turn);
  const pagesTrack = pageTrack(turns);
  const pageY = useTransform(progress, pagesTrack.input, pagesTrack.output);
  const tapOpacity = useTransform(progress, tapRange, [0, 1, 1, 0]);
  const tapScale = useTransform(progress, tapRange, [1.7, 1, 0.9, 1.3]);
  const toggledOpacity = useTransform(progress, [0.63, 0.66], [0, 1]);
  const pulseOpacity = useTransform(progress, pulseRange, [0, 0.9, 0]);
  const pulseScale = useTransform(progress, pulseRange, [1, 1.02, 1.12]);

  const covers = pinnedAreas.map((area) => (
    <span
      key={`${area.top}-${area.left}`}
      className="absolute bg-black"
      style={areaStyle(area)}
    />
  ));

  return (
    <div role="img" aria-label={label} className={cn('relative', className)}>
      {toggle && (
        <motion.div
          aria-hidden="true"
          data-testid="watch-pulse"
          className="absolute inset-y-[12%] right-[4%] left-[9%] rounded-[32%] border-3 border-[#0a93ff]"
          style={{ opacity: pulseOpacity, scale: pulseScale }}
        />
      )}
      <WatchFrame
        className="w-full"
        sizes={sizes}
        overlay={
          <>
            <Crown progress={progress} track={pageCrownTrack(turns)} />
            <CrownHint
              progress={progress}
              tracks={pageHintTracks(turns)}
              direction="down"
              color={hintColor}
            />
          </>
        }
      >
        <motion.div
          data-testid="watch-pages"
          className="absolute inset-0"
          style={{ y: pageY }}
        >
          {pages.map((page, index) => (
            <PageScreen
              key={page.image ? page.image.src : page.id}
              page={page}
              sizes={sizes}
            >
              {toggle && index === pages.length - 1 && (
                <motion.div
                  data-testid="watch-toggled"
                  className="absolute inset-0"
                  style={{ opacity: toggledOpacity }}
                >
                  <WatchScreen
                    image={{ ...toggle.image, alt: '' }}
                    sizes={sizes}
                  />
                </motion.div>
              )}
              {covers}
              {toggle && index === pages.length - 1 && (
                <motion.span
                  className="absolute -mt-[8.65%] -ml-[8.65%] aspect-square w-[17.3%] rounded-full bg-white/55"
                  style={{
                    top: `${toggle.tap.top}%`,
                    left: `${toggle.tap.left}%`,
                    opacity: tapOpacity,
                    scale: tapScale,
                  }}
                />
              )}
            </PageScreen>
          ))}
        </motion.div>

        {shade}

        {pinnedAreas.length > 0 && (
          <div className="absolute inset-0 mix-blend-lighten">
            {pages.map((page, index) => (
              <PinnedPage
                key={page.image ? page.image.src : page.id}
                page={page}
                areas={pinnedAreas}
                sizes={sizes}
                progress={progress}
                turn={turns[index - 1]}
              />
            ))}
          </div>
        )}
      </WatchFrame>
    </div>
  );
}

type ScrollWatchValueProps = WatchProps & {
  /** 크라운을 한 번씩 돌리는 구간과 방향 */
  turns: CrownTurn[];
  /** 방향별 화살표 색 */
  hintColors: Record<CrownTurn['direction'], string>;
  /** 제자리에 있는 화면. 값은 같은 `progress`를 보고 스스로 바꾼다. */
  children: ReactNode;
};

/** 값 바꾸기. 화면은 그대로 두고 `turns` 구간마다 크라운과 화살표만 움직인다. */
export function ScrollWatchValueAction({
  label,
  turns,
  hintColors,
  progress,
  className,
  sizes,
  children,
}: ScrollWatchValueProps) {
  return (
    <div role="img" aria-label={label} className={cn('relative', className)}>
      <WatchFrame
        className="w-full"
        sizes={sizes}
        overlay={
          <>
            <Crown progress={progress} track={turnCrownTrack(turns)} />
            {(['up', 'down'] as const).map((direction) => (
              <CrownHint
                key={direction}
                progress={progress}
                tracks={turnHintTracks(turns, direction)}
                direction={direction}
                color={hintColors[direction]}
              />
            ))}
          </>
        }
      >
        {children}
      </WatchFrame>
    </div>
  );
}
