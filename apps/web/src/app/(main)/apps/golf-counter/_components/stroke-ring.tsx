import {
  type HoleState,
  type SegmentKind,
  ringSegments,
} from '../_utils/golf-motion';

/** 찍은 화면에서 링의 가운데 */
const center = { x: 211, y: 307 };

const colors: Record<SegmentKind, string> = {
  swing: 'var(--color-golf-swing)',
  putt: 'var(--color-golf-putt)',
  empty: 'transparent',
};

/** 12시부터 시계 방향으로 나눈 칸 하나. 칸 사이 간격은 앱의 `StrokeRing`과 같다. */
function arcPath(index: number, count: number, radius: number): string {
  const gap = 0.08 / count;
  const pointAt = (turn: number) => {
    const angle = (turn - 0.25) * 2 * Math.PI;
    const x = center.x + radius * Math.cos(angle);
    const y = center.y + radius * Math.sin(angle);
    // 서버와 브라우저의 계산이 끝자리에서 달라질 수 있어 자릿수를 맞춘다
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };

  return `M${pointAt(index / count + gap)}A${radius} ${radius} 0 0 1 ${pointAt((index + 1) / count - gap)}`;
}

type SegmentProps = {
  d: string;
  kind: SegmentKind;
  width: number;
};

function Segment({ d, kind, width }: SegmentProps) {
  const isFilled = kind !== 'empty';

  return (
    <path
      d={d}
      data-kind={kind}
      pathLength={1}
      strokeDasharray="1 2"
      strokeDashoffset={isFilled ? 0 : 1}
      stroke={colors[kind]}
      strokeWidth={width}
      className="transition-[stroke-dashoffset] duration-220 ease-out"
    />
  );
}

type Props = Pick<HoleState, 'par' | 'swings' | 'putts'>;

/** 한 타에 한 칸씩 차는 링. 파를 넘긴 타수는 바깥쪽 얇은 줄로 보인다. */
export function StrokeRing({ par, swings, putts }: Props) {
  const { slots, overflow } = ringSegments({ par, swings, putts });

  return (
    <svg
      viewBox="0 0 422 514"
      fill="none"
      strokeLinecap="round"
      className="absolute inset-0 size-full"
    >
      {slots.map((_, i) => (
        <path
          key={i}
          d={arcPath(i, par, 90)}
          stroke="#242425"
          strokeWidth="20"
        />
      ))}
      <g data-testid="ring-slots">
        {slots.map((kind, i) => (
          <Segment key={i} d={arcPath(i, par, 90)} kind={kind} width={20} />
        ))}
      </g>
      <g data-testid="ring-overflow">
        {slots.map((_, i) => (
          <Segment
            key={i}
            d={arcPath(i, par, 110)}
            kind={overflow[i] ?? 'empty'}
            width={8}
          />
        ))}
      </g>
    </svg>
  );
}
