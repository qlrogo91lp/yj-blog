'use client';

import { type RefObject, useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';

type Options = {
  /** 단계마다 머무는 시간(초) */
  durations: number[];
  /** 멈춘 그림과 같은 단계. 여기서부터 이어서 움직인다. */
  startIndex: number;
};

type Timeline<T extends Element> = {
  ref: RefObject<T | null>;
  /** 지금 단계. 아직 움직이지 않았으면 `null`이고, 그때는 멈춘 그림을 그린다. */
  step: number | null;
};

/**
 * 정해진 단계를 되풀이한다. 서버 렌더와 "움직임 줄이기"에서는 늘 `null`이라
 * 첫 렌더가 서로 같고, 화면 밖에 있는 동안에는 멈춘다.
 */
export function useTimeline<T extends Element>({
  durations,
  startIndex,
}: Options): Timeline<T> {
  const ref = useRef<T>(null);
  const isInView = useInView(ref);
  const prefersReducedMotion = useReducedMotion();
  const [step, setStep] = useState<number | null>(null);

  const isPlaying = isInView && !prefersReducedMotion;
  const current = step ?? startIndex;
  const duration = durations[current];
  const next = (current + 1) % durations.length;

  useEffect(() => {
    if (!isPlaying) return;

    const timer = setTimeout(() => setStep(next), duration * 1000);
    return () => clearTimeout(timer);
  }, [isPlaying, duration, next]);

  return { ref, step };
}
