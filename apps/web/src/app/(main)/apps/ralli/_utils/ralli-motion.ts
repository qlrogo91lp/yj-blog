import type { CrownTurn } from '../../_utils/crown-motion';

export type Side = 'me' | 'opp';

export type MatchScore = {
  me: string;
  opp: string;
  games: [me: number, opp: number];
};

export type RallyStep = MatchScore & {
  seconds: number;
  /** 이 단계가 끝날 때 누르는 쪽 */
  tap?: Side;
};

/** 첫 화면: 톡톡 눌러 점수를 올리고 게임을 딴다 (13초 되풀이) */
export const rallySteps: RallyStep[] = [
  { me: '0', opp: '0', games: [4, 3], seconds: 2, tap: 'me' },
  { me: '15', opp: '0', games: [4, 3], seconds: 2, tap: 'opp' },
  { me: '15', opp: '15', games: [4, 3], seconds: 2, tap: 'me' },
  { me: '30', opp: '15', games: [4, 3], seconds: 2, tap: 'me' },
  { me: '40', opp: '15', games: [4, 3], seconds: 2, tap: 'me' },
  { me: '0', opp: '0', games: [5, 3], seconds: 3 },
];

/** 멈춘 그림은 30 : 15 */
export const rallyStillIndex = 3;

export type FormatState = {
  games: 4 | 5 | 6;
  isNoAd: boolean;
  isMatchTiebreak: boolean;
  isBestOfThree: boolean;
};

export type FormatTarget = 'games' | 'noAd' | 'matchTiebreak' | 'bestOfThree';

export type FormatStep = FormatState & {
  seconds: number;
  /** 이 단계가 끝날 때 누르는 자리 */
  tap?: FormatTarget;
  /** 방금 누른 것과 맞는 항목의 순서 */
  point?: number;
};

/** 경기 방식: 새 경기 화면에서 차례로 고른다 (11초 되풀이) */
export const formatSteps: FormatStep[] = [
  {
    games: 6,
    isNoAd: false,
    isMatchTiebreak: false,
    isBestOfThree: false,
    seconds: 2.1,
    tap: 'games',
  },
  {
    games: 4,
    isNoAd: false,
    isMatchTiebreak: false,
    isBestOfThree: false,
    seconds: 1.8,
    tap: 'noAd',
    point: 1,
  },
  {
    games: 4,
    isNoAd: true,
    isMatchTiebreak: false,
    isBestOfThree: false,
    seconds: 1.8,
    tap: 'matchTiebreak',
    point: 2,
  },
  {
    games: 4,
    isNoAd: true,
    isMatchTiebreak: true,
    isBestOfThree: false,
    seconds: 2,
    tap: 'bestOfThree',
    point: 2,
  },
  {
    games: 4,
    isNoAd: true,
    isMatchTiebreak: true,
    isBestOfThree: true,
    seconds: 3.3,
    point: 0,
  },
];

/** 멈춘 그림은 스위치를 다 고른 상태 */
export const formatStillIndex = 3;

/** 크라운을 한 번 돌릴 때 1점만 들어간다. 사이에는 쉬는 칸을 둔다. (앱의 `CrownPointGate`) */
export const crownTurns: (CrownTurn & { scoredAt: number })[] = [
  { range: [0.08, 0.26], direction: 'up', scoredAt: 0.19 },
  { range: [0.34, 0.52], direction: 'up', scoredAt: 0.45 },
  { range: [0.6, 0.78], direction: 'down', scoredAt: 0.71 },
];

const crownScores: MatchScore[] = [
  { me: '0', opp: '0', games: [4, 3] },
  { me: '15', opp: '0', games: [4, 3] },
  { me: '30', opp: '0', games: [4, 3] },
  { me: '30', opp: '15', games: [4, 3] },
];

/** 고정 구간의 진행도에 맞는 점수. 건너뛰거나 되감아도 진행도만 보고 정한다. */
export function scoreAt(progress: number): MatchScore {
  return crownScores[
    crownTurns.filter(({ scoredAt }) => progress >= scoredAt).length
  ];
}
