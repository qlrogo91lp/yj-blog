import {
  type CrownTurn,
  type ScrollRange,
  pageCrownTrack,
  pageHintTracks,
  pageTrack,
  turnCrownTrack,
  turnHintTracks,
} from './crown-motion';

/** 하루치핏: 두 장을 한 번 넘긴다 */
const twoPages: ScrollRange[] = [[0.08, 0.48]];
/** GolfCounter 시안(YJ-67): 세 장을 두 번 넘긴다 */
const threePages: ScrollRange[] = [
  [0.08, 0.4],
  [0.54, 0.86],
];

describe('화면 넘기기', () => {
  it('두 장이면 하루치핏에서 쓰던 값 그대로다', () => {
    expect(pageTrack(twoPages)).toEqual({
      input: [0.08, 0.48],
      output: ['0%', '-100%'],
    });
    expect(pageCrownTrack(twoPages)).toEqual({
      input: [0.04, 0.5],
      output: ['45%', '0%'],
    });
    expect(pageHintTracks(twoPages)).toEqual({
      opacity: { input: [0.42, 0.5], output: [1, 0] },
      y: { input: [0, 0.5], output: ['-25%', '44%'] },
    });
  });

  it('세 장이면 가운데 장에서 한 번 멈춘다', () => {
    expect(pageTrack(threePages)).toEqual({
      input: [0.08, 0.4, 0.54, 0.86],
      output: ['0%', '-100%', '-100%', '-200%'],
    });
    expect(pageCrownTrack(threePages)).toEqual({
      input: [0.04, 0.42, 0.5, 0.88],
      output: ['45%', '10%', '10%', '-25%'],
    });
    expect(pageHintTracks(threePages)).toEqual({
      opacity: {
        input: [0.34, 0.42, 0.5, 0.54, 0.8, 0.88],
        output: [1, 0, 0, 1, 1, 0],
      },
      y: {
        input: [0, 0.42, 0.5, 0.88],
        output: ['-25%', '44%', '-25%', '44%'],
      },
    });
  });
});

describe('값 바꾸기', () => {
  const turns: CrownTurn[] = [
    { range: [0.08, 0.26], direction: 'up' },
    { range: [0.34, 0.52], direction: 'up' },
    { range: [0.6, 0.78], direction: 'down' },
  ];

  it('크라운이 방향대로 돌고 사이에서는 멈춘다', () => {
    expect(turnCrownTrack(turns)).toEqual({
      input: [0.08, 0.26, 0.34, 0.52, 0.6, 0.78],
      output: ['20%', '0%', '0%', '-20%', '-20%', '0%'],
    });
  });

  it('위쪽 화살표는 처음부터 보이고 위로 돌리기가 끝나면 사라진다', () => {
    expect(turnHintTracks(turns, 'up').opacity).toEqual({
      input: [0.08, 0.26, 0.3, 0.34, 0.52, 0.56],
      output: [1, 1, 0.25, 1, 1, 0],
    });
  });

  it('아래쪽 화살표는 아래로 돌릴 때만 보인다', () => {
    expect(turnHintTracks(turns, 'down')).toEqual({
      opacity: { input: [0.56, 0.6, 0.78, 0.82], output: [0, 1, 1, 0] },
      y: { input: [0.6, 0.78], output: ['-19%', '28%'] },
    });
  });
});
