import type { ScrollRange } from '../../_utils/crown-motion';

/** 링에 채우는 타수의 종류. 스윙은 초록, 퍼트는 주황이다. */
export type StrokeKind = 'swing' | 'putt';

export type HoleState = {
  number: number;
  par: 3 | 4 | 5;
  /** 앞 홀까지의 타수와 파 합계 */
  before: { strokes: number; par: number };
  swings: number;
  putts: number;
  /** 지금 링을 누르면 더해지는 것 */
  mode: StrokeKind;
};

export type RoundTarget = 'par5' | 'ring' | 'mode' | 'undo';

export type RoundStep = {
  seconds: number;
  hole: HoleState;
  /** 파 고르기 화면. 없으면 타수 화면이다. */
  parPicker?: { isPicked: boolean };
  /** 이 단계가 끝날 때 누르는 자리 */
  tap?: RoundTarget;
  /** 이 단계와 맞는 항목의 순서 */
  point?: number;
};

const withSign = (value: number) => (value > 0 ? `+${value}` : `${value}`);

/**
 * 앱은 지금 치고 있는 홀의 타수까지 총타수와 오버파에 바로 더한다.
 * 이번 홀의 파는 첫 타를 쳤을 때부터 센다. (앱의 `RoundSnapshot`)
 */
export function roundScore({ par, before, swings, putts }: HoleState) {
  const strokes = swings + putts;
  const total = before.strokes + strokes;
  const parSoFar = before.par + (strokes > 0 ? par : 0);

  return { strokes, total, overPar: withSign(total - parSoFar) };
}

export type SegmentKind = StrokeKind | 'empty';

/** 파만큼의 칸에 스윙, 퍼트 순으로 채우고, 파를 넘긴 타수는 바깥 줄로 보낸다. (앱의 `RingSegments`) */
export function ringSegments({
  par,
  swings,
  putts,
}: Pick<HoleState, 'par' | 'swings' | 'putts'>) {
  const strokes: SegmentKind[] = [
    ...Array<SegmentKind>(swings).fill('swing'),
    ...Array<SegmentKind>(putts).fill('putt'),
  ];

  return {
    slots: Array.from({ length: par }, (_, i) => strokes[i] ?? 'empty'),
    overflow: strokes.slice(par, par * 2),
  };
}

const hole12: HoleState = {
  number: 12,
  par: 4,
  before: { strokes: 47, par: 42 },
  swings: 0,
  putts: 0,
  mode: 'swing',
};
const hole12Done: HoleState = { ...hole12, swings: 2, putts: 2, mode: 'putt' };

/**
 * 첫 화면: 스윙 2번, 퍼트 2번 (13초 되풀이).
 * 멈춘 그림에서 이어서 움직이므로, 다 찬 모습을 둘로 나눠 첫 움직임이 금방 보이게 한다.
 */
export const heroSteps: RoundStep[] = [
  { hole: hole12, seconds: 2, tap: 'ring' },
  { hole: { ...hole12, swings: 1 }, seconds: 1.4, tap: 'ring' },
  { hole: { ...hole12, swings: 2 }, seconds: 1.6, tap: 'mode' },
  { hole: { ...hole12, swings: 2, mode: 'putt' }, seconds: 1.6, tap: 'ring' },
  { hole: { ...hole12Done, putts: 1 }, seconds: 1.4, tap: 'ring' },
  { hole: hole12Done, seconds: 3.5 },
  { hole: hole12Done, seconds: 1.5 },
];

export const heroStillIndex = 6;

const hole4: HoleState = {
  number: 4,
  par: 5,
  before: { strokes: 13, par: 11 },
  swings: 0,
  putts: 0,
  mode: 'swing',
};
const hole4Putting: HoleState = { ...hole4, swings: 3, mode: 'putt' };
const hole4Done: HoleState = { ...hole4Putting, putts: 2 };

/** 타수 세기: 파 고르기 → 스윙 3번 → 퍼트 3번 → 되돌리기 (15.5초 되풀이) */
export const countSteps: RoundStep[] = [
  {
    hole: hole4,
    parPicker: { isPicked: false },
    seconds: 1.8,
    tap: 'par5',
    point: 2,
  },
  { hole: hole4, parPicker: { isPicked: true }, seconds: 0.3, point: 2 },
  { hole: hole4, seconds: 1.2, tap: 'ring', point: 2 },
  { hole: { ...hole4, swings: 1 }, seconds: 1, tap: 'ring' },
  { hole: { ...hole4, swings: 2 }, seconds: 1, tap: 'ring' },
  { hole: { ...hole4, swings: 3 }, seconds: 1.2, tap: 'mode' },
  { hole: hole4Putting, seconds: 1.2, tap: 'ring', point: 0 },
  { hole: { ...hole4Putting, putts: 1 }, seconds: 1, tap: 'ring', point: 0 },
  { hole: hole4Done, seconds: 1, tap: 'ring', point: 0 },
  { hole: { ...hole4Putting, putts: 3 }, seconds: 1.7, tap: 'undo' },
  { hole: hole4Done, seconds: 3.1, point: 1 },
  { hole: hole4Done, seconds: 1 },
];

export const countStillIndex = 11;

/** 스코어카드로 넘어가는 구간. 타수 화면 → 1–9홀 → 10–18홀 */
export const scorecardTurns = [
  [0.08, 0.4],
  [0.54, 0.86],
] as const satisfies ScrollRange[];

/** 지금 보이는 화면의 순서. 반쯤 넘어왔을 때 바뀐다. 진행도만 보고 정한다. */
export function pageAt(
  progress: number,
  turns: readonly ScrollRange[]
): number {
  return turns.filter(([start, end]) => progress >= (start + end) / 2).length;
}
