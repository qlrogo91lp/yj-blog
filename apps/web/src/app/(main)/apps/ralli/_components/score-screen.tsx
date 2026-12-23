'use client';

import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { MatchScore } from '../_utils/ralli-motion';

type DigitsProps = {
  value: string | number;
  className?: string;
};

/** 값이 바뀔 때만 톡 튀어나온다. 처음 그릴 때는 움직이지 않는다. */
function Digits({ value, className }: DigitsProps) {
  return (
    <span className={cn('relative block', className)}>
      <AnimatePresence initial={false}>
        <motion.span
          key={value}
          className="absolute inset-0 text-center"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: [0.7, 1.14, 1] }}
          transition={{ duration: 0.3 }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

type Props = MatchScore & {
  /** 바탕과 글자 사이. 점수가 오를 때 반쪽을 밝히는 데 쓴다. */
  flash?: ReactNode;
  /** 맨 위. 누르는 자리를 보이는 데 쓴다. */
  tap?: ReactNode;
};

/**
 * 워치의 점수 화면. 앱에서 찍은 422 x 514 화면의 1px을 `--spacing` 한 칸으로 써서
 * 워치 폭이 바뀌어도 같은 비율로 커지고 작아진다. 워치 틀이 화면보다 조금 넓어
 * 바탕색만 틀 끝까지 칠한다.
 */
export function ScoreScreen({ me, opp, games, flash, tap }: Props) {
  return (
    <div className="[container-type:size] size-full">
      <div
        data-testid="score-screen"
        className="ralli-screen relative size-full leading-none text-white [--spacing:calc(100cqh/514)]"
      >
        <span className="absolute inset-y-0 left-0 w-1/2 bg-ralli-me-bg" />
        <span className="absolute inset-y-0 right-0 w-1/2 bg-ralli-opp-bg" />
        {flash}

        <div className="absolute inset-y-0 left-1/2 w-422 -translate-x-1/2">
          <span className="absolute top-40 left-34 grid size-72 place-items-center rounded-full bg-black">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-42"
            >
              <path d="M14.5 5l-7 7 7 7" />
            </svg>
          </span>
          <span className="absolute top-40 right-35 text-[calc(33*var(--spacing))] font-medium tracking-[-0.02em]">
            9:41
          </span>

          <div className="absolute top-81 left-143 h-66 w-136 rounded-full bg-black/80 text-[calc(34*var(--spacing))] font-extrabold shadow-[inset_0_0_0_calc(2*var(--spacing))_rgb(255_255_255/0.3)]">
            <Digits
              value={games[0]}
              className="absolute top-16 left-10 h-34 w-50 text-ralli-me"
            />
            <span className="absolute inset-x-0 top-14 text-center">:</span>
            <Digits
              value={games[1]}
              className="absolute top-16 right-9 h-34 w-50 text-ralli-opp"
            />
          </div>

          <div className="absolute top-206 left-0 w-211 text-center text-ralli-me">
            <span className="text-[calc(24*var(--spacing))] font-bold tracking-[-0.03em]">
              ME
            </span>
          </div>
          <div className="absolute top-206 right-0 w-211 text-center text-ralli-opp">
            <span className="text-[calc(24*var(--spacing))] font-bold tracking-[-0.03em]">
              OPP
            </span>
          </div>
          <Digits
            value={me}
            className="absolute top-255 left-0 h-88 w-211 text-[calc(88*var(--spacing))] font-extrabold tracking-[-0.1em] text-ralli-me"
          />
          <Digits
            value={opp}
            className="absolute top-255 right-0 h-88 w-211 text-[calc(88*var(--spacing))] font-extrabold tracking-[-0.1em] text-ralli-opp"
          />

          <span className="absolute top-387 left-131 flex h-57 w-161 items-center justify-center gap-12 rounded-full bg-white/18 text-[calc(26*var(--spacing))] font-semibold text-white/85 shadow-[inset_0_0_0_calc(2*var(--spacing))_rgb(255_255_255/0.14)]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-29"
            >
              <path d="M7.5 3.5L3 8l4.5 4.5M3 8h12.5a5.5 5.5 0 0 1 0 11H11" />
            </svg>
            Undo
          </span>
          <span className="absolute inset-x-0 top-498 flex justify-center gap-9">
            <span className="size-13 rounded-full bg-white/30" />
            <span className="size-13 rounded-full bg-white" />
            <span className="size-13 rounded-full bg-white/30" />
          </span>
          {tap}
        </div>
      </div>
    </div>
  );
}
