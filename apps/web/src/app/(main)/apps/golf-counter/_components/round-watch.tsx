import { TapDot } from '../../_components/tap-dot';
import { WatchFrame } from '../../_components/watch-frame';
import type { RoundStep, RoundTarget } from '../_utils/golf-motion';
import { CounterScreen } from './counter-screen';
import { ParScreen } from './par-screen';
import { WatchCanvas } from './watch-canvas';

type Point = { x: number; y: number };

/** 누르는 자리의 가운데. 찍은 화면에서 잰 값이다. */
const targets: Record<RoundTarget, Point> = {
  par5: { x: 211, y: 445 },
  ring: { x: 211, y: 307 },
  mode: { x: 358, y: 145 },
  undo: { x: 358, y: 437 },
};

const dotSize = 70;
const spacing = (value: number) => `calc(${value} * var(--spacing))`;

/** 손가락이 앞서 누른 자리에서 다가온다. */
function offsetFrom(previous: RoundTarget | undefined, target: Point) {
  const start = previous ? targets[previous] : target;
  return { x: spacing(start.x - target.x), y: spacing(start.y - target.y) };
}

type Props = {
  label: string;
  steps: RoundStep[];
  /** 지금 단계. 아직 움직이지 않으면 `null`이고 멈춘 그림을 그린다. */
  step: number | null;
  stillIndex: number;
  pageCount: number;
  sizes: string;
  isEager?: boolean;
};

/** 단계대로 타수가 쌓이는 워치. 몇 번째 단계인지는 밖에서 정한다. */
export function RoundWatch({
  label,
  steps,
  step,
  stillIndex,
  pageCount,
  sizes,
  isEager,
}: Props) {
  const { hole, parPicker } = steps[step ?? stillIndex];
  // 누른 자리는 값이 바뀐 뒤에 사라지므로 바로 앞 단계의 것도 함께 둔다
  const visibleSteps =
    step === null ? [] : [(step + steps.length - 1) % steps.length, step];

  return (
    <div role="img" aria-label={label}>
      <WatchFrame className="w-full" sizes={sizes} isEager={isEager}>
        <WatchCanvas>
          {parPicker ? (
            <ParScreen hole={hole} isPicked={parPicker.isPicked} />
          ) : (
            <CounterScreen hole={hole} pageCount={pageCount} />
          )}
          {visibleSteps.map((index) => {
            const { tap, seconds } = steps[index];
            if (!tap) return null;
            const target = targets[tap];
            return (
              <TapDot
                key={index}
                seconds={seconds}
                from={offsetFrom(steps[index - 1]?.tap, target)}
                style={{
                  top: spacing(target.y - dotSize / 2),
                  left: spacing(target.x - dotSize / 2),
                }}
                className="size-70"
              />
            );
          })}
        </WatchCanvas>
      </WatchFrame>
    </div>
  );
}
