import {
  type RoundStep,
  countSteps,
  countStillIndex,
  heroSteps,
  heroStillIndex,
  pageAt,
  ringSegments,
  roundScore,
  scorecardTurns,
} from './golf-motion';

const total = (steps: RoundStep[]) =>
  steps.reduce((sum, { seconds }) => sum + seconds, 0);

/** 앞 단계와 값이 같으면 빼고 "총타수 오버파"를 차례로 적는다. */
const scores = (steps: RoundStep[]) =>
  steps
    .map(({ hole }) => {
      const { total, overPar } = roundScore(hole);
      return `${total} ${overPar}`;
    })
    .filter((score, i, all) => score !== all[i - 1]);

describe('roundScore', () => {
  // 시안의 "숫자 규칙" 표
  const pars = [4, 4, 3, 5, 4, 3, 4, 4, 4, 4, 3, 4];
  const strokes = [5, 5, 3, 5, 5, 3, 5, 4, 4, 5, 3, 4];
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

  it.each([
    ['첫 화면', heroSteps],
    ['타수 세기', countSteps],
  ])('%s의 앞 홀 합계는 숫자 규칙 표와 같다', (_, steps) => {
    for (const { hole } of steps) {
      expect(hole.par).toBe(pars[hole.number - 1]);
      expect(hole.before).toEqual({
        strokes: sum(strokes.slice(0, hole.number - 1)),
        par: sum(pars.slice(0, hole.number - 1)),
      });
    }
  });

  it('멈춘 그림은 그 홀을 표의 타수로 마친 모습이다', () => {
    for (const { hole } of [
      heroSteps[heroStillIndex],
      countSteps[countStillIndex],
    ]) {
      expect(roundScore(hole).strokes).toBe(strokes[hole.number - 1]);
    }
    expect(roundScore(heroSteps[heroStillIndex].hole)).toEqual({
      strokes: 4,
      total: 51,
      overPar: '+5',
    });
  });
});

describe('첫 화면', () => {
  it('누를 때마다 총타수와 오버파가 함께 바뀌고 13초에 한 번 되풀이한다', () => {
    expect(scores(heroSteps)).toEqual([
      '47 +5',
      '48 +2',
      '49 +3',
      '50 +4',
      '51 +5',
    ]);
    expect(total(heroSteps)).toBeCloseTo(13);
  });

  it('스윙 두 번, 퍼트로 바꾸기, 퍼트 두 번 순서로 누른다', () => {
    expect(heroSteps.flatMap(({ tap }) => tap ?? [])).toEqual([
      'ring',
      'ring',
      'mode',
      'ring',
      'ring',
    ]);
  });
});

describe('타수 세기', () => {
  it('6타까지 갔다가 되돌리고 15.5초에 한 번 되풀이한다', () => {
    expect(scores(countSteps)).toEqual([
      '13 +2',
      '14 -2',
      '15 -1',
      '16 0',
      '17 +1',
      '18 +2',
      '19 +3',
      '18 +2',
    ]);
    expect(countSteps.flatMap(({ tap }) => tap ?? [])).toEqual([
      'par5',
      'ring',
      'ring',
      'ring',
      'mode',
      'ring',
      'ring',
      'ring',
      'undo',
    ]);
    expect(total(countSteps)).toBeCloseTo(15.5);
  });

  it('파 고르기, 스윙과 퍼트, 되돌리기 순서로 항목이 켜진다', () => {
    const lit = countSteps
      .map(({ point }) => point)
      .filter((point, i, all) => point !== all[i - 1]);
    expect(lit).toEqual([2, undefined, 0, undefined, 1, undefined]);
  });
});

it.each([
  ['첫 화면', heroSteps],
  ['타수 세기', countSteps],
])('%s: 누른 자리대로만 값이 바뀐다', (_, steps) => {
  steps.slice(0, -1).forEach(({ hole, tap }, i) => {
    const next = steps[i + 1].hole;
    const expected = { ...hole };
    if (tap === 'mode') expected.mode = 'putt';
    if (tap === 'undo') expected.putts -= 1;
    if (tap === 'ring') expected[hole.mode === 'swing' ? 'swings' : 'putts']++;
    expect(next).toEqual(expected);
  });
});

describe('ringSegments', () => {
  it('스윙 뒤에 퍼트를 채우고 남은 칸은 비워 둔다', () => {
    expect(ringSegments({ par: 5, swings: 2, putts: 1 })).toEqual({
      slots: ['swing', 'swing', 'putt', 'empty', 'empty'],
      overflow: [],
    });
  });

  it('파를 넘긴 타수는 바깥 줄로 간다', () => {
    expect(ringSegments({ par: 5, swings: 3, putts: 3 })).toEqual({
      slots: ['swing', 'swing', 'swing', 'putt', 'putt'],
      overflow: ['putt'],
    });
  });
});

describe('pageAt', () => {
  it.each([
    [0, 0],
    [0.23, 0],
    [0.25, 1],
    [0.47, 1],
    [0.69, 1],
    [0.71, 2],
    [1, 2],
  ])('진행 %s에서 %s번째 화면', (progress, page) => {
    expect(pageAt(progress, scorecardTurns)).toBe(page);
  });
});
