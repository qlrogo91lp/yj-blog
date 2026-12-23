import {
  crownTurns,
  formatSteps,
  rallySteps,
  rallyStillIndex,
  scoreAt,
} from './ralli-motion';

const total = (steps: { seconds: number }[]) =>
  steps.reduce((sum, { seconds }) => sum + seconds, 0);

describe('scoreAt', () => {
  it.each([
    [0, '0:0'],
    [0.18, '0:0'],
    [0.19, '15:0'],
    [0.44, '15:0'],
    [0.45, '30:0'],
    [0.7, '30:0'],
    [0.71, '30:15'],
    [1, '30:15'],
  ])('진행 %s에서 %s', (progress, expected) => {
    const { me, opp, games } = scoreAt(progress);
    expect(`${me}:${opp}`).toBe(expected);
    expect(games).toEqual([4, 3]);
  });

  it('크라운을 한 번 돌리는 동안 1점만 들어간다', () => {
    for (const { range, scoredAt } of crownTurns) {
      expect(scoredAt).toBeGreaterThan(range[0]);
      expect(scoredAt).toBeLessThan(range[1]);
    }
  });
});

describe('첫 화면의 점수', () => {
  it('시안의 순서대로 오르고 13초에 한 번 되풀이한다', () => {
    expect(
      rallySteps.map(({ me, opp, games }) => `${me}:${opp} ${games.join(':')}`)
    ).toEqual([
      '0:0 4:3',
      '15:0 4:3',
      '15:15 4:3',
      '30:15 4:3',
      '40:15 4:3',
      '0:0 5:3',
    ]);
    expect(total(rallySteps)).toBe(13);
  });

  it('누른 쪽의 점수만 바뀐다', () => {
    rallySteps.slice(0, -2).forEach((step, i) => {
      const next = rallySteps[i + 1];
      expect(next.me !== step.me).toBe(step.tap === 'me');
      expect(next.opp !== step.opp).toBe(step.tap === 'opp');
    });
  });

  it('멈춘 그림은 30 : 15다', () => {
    expect(rallySteps[rallyStillIndex]).toMatchObject({ me: '30', opp: '15' });
  });
});

describe('경기 방식', () => {
  it('Games, No-AD, Match Tiebreak, Best of 3 순서로 누르고 11초에 한 번 되풀이한다', () => {
    expect(formatSteps.map(({ tap }) => tap)).toEqual([
      'games',
      'noAd',
      'matchTiebreak',
      'bestOfThree',
      undefined,
    ]);
    expect(formatSteps.map(({ point }) => point)).toEqual([
      undefined,
      1,
      2,
      2,
      0,
    ]);
    expect(total(formatSteps)).toBeCloseTo(11);
  });
});
