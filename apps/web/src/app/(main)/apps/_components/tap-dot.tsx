import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

/** 누르는 순간보다 이만큼 먼저 나타난다. `app-landing.css`의 `app-tap`과 맞춘 값이다. */
const leadSeconds = 0.75;

type Props = {
  /** 이 단계에 머무는 시간(초). 끝나는 순간에 누른다. */
  seconds: number;
  /** 위치와 크기 */
  className?: string;
  /** 다가오기 시작하는 자리. 멈춘 자리에서의 거리다. */
  from?: { x: string; y: string };
  /** 위치를 값으로 계산할 때 쓴다. */
  style?: CSSProperties;
};

/** 화면을 누르는 손가락 자리. 나타나서 누르고 사라지기까지 한 번만 움직인다. */
export function TapDot({ seconds, className, from, style }: Props) {
  const motionStyle: CSSProperties & Record<`--${string}`, string> = {
    animationDelay: `${seconds - leadSeconds}s`,
    '--tap-from-x': from?.x ?? '0px',
    '--tap-from-y': from?.y ?? '0px',
  };

  return (
    <span
      data-testid="tap-dot"
      className={cn('app-tap absolute rounded-full bg-white/50', className)}
      style={{ ...style, ...motionStyle }}
    />
  );
}
