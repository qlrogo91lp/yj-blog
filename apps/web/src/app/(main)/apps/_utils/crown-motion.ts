/** `useTransform`에 그대로 넘기는 구간과 값 */
export type MotionTrack<T extends string | number> = {
  input: number[];
  output: T[];
};

/** 고정 구간의 진행(0~1)에서 움직임이 시작하고 끝나는 지점 */
export type ScrollRange = readonly [start: number, end: number];

/** 크라운을 한 번 돌리는 구간. `up`이 크라운을 위로 돌리는 방향이다. */
export type CrownTurn = {
  range: ScrollRange;
  direction: 'up' | 'down';
};

export type HintTracks = {
  opacity: MotionTrack<number>;
  y: MotionTrack<string>;
};

const round = (value: number) => Number(value.toFixed(4));
const percent = (value: number) => `${round(value)}%`;

/** 구간마다 한 장씩 넘긴다. 구간 사이에서는 그 장에 멈춰 있다. */
export function pageTrack(turns: ScrollRange[]): MotionTrack<string> {
  return {
    input: turns.flat(),
    output: turns.flatMap((_, i) => [
      percent(i * -100),
      percent((i + 1) * -100),
    ]),
  };
}

/**
 * 크라운 띠는 창보다 네 배 길고, 45%에서 -25%까지 움직여도 끝이 보이지 않는다.
 * 그 안에서 장마다 같은 만큼 돌린다.
 */
export function pageCrownTrack(turns: ScrollRange[]): MotionTrack<string> {
  const step = Math.min(45, 70 / turns.length);

  return {
    input: turns.flatMap(([start, end]) => [
      round(start - 0.04),
      round(end + 0.02),
    ]),
    output: turns.flatMap((_, i) => [
      percent(45 - i * step),
      percent(45 - (i + 1) * step),
    ]),
  };
}

/** 넘길 때마다 화살표가 내려가며 사라지고, 다음 차례에 위에서 다시 나타난다. */
export function pageHintTracks(turns: ScrollRange[]): HintTracks {
  const opacity: MotionTrack<number> = { input: [], output: [] };
  const y: MotionTrack<string> = { input: [], output: [] };

  turns.forEach(([start, end], i) => {
    const appearAt = round(start - 0.04);
    const goneAt = round(end + 0.02);

    if (i > 0) {
      opacity.input.push(appearAt, start);
      opacity.output.push(0, 1);
    }
    opacity.input.push(round(end - 0.06), goneAt);
    opacity.output.push(1, 0);

    y.input.push(i === 0 ? 0 : appearAt, goneAt);
    y.output.push('-25%', '44%');
  });

  return { opacity, y };
}

/** 위로 돌리면 올라가고 아래로 돌리면 내려온다. 전체 움직임의 가운데를 0에 맞춘다. */
export function turnCrownTrack(turns: CrownTurn[]): MotionTrack<string> {
  const step = 20;
  const stops = turns.reduce(
    (acc, { direction }) => [
      ...acc,
      acc[acc.length - 1] + (direction === 'up' ? -step : step),
    ],
    [0]
  );
  const center = (Math.max(...stops) + Math.min(...stops)) / 2;

  return {
    input: turns.flatMap(({ range }) => [...range]),
    output: turns.flatMap((_, i) => [
      percent(stops[i] - center),
      percent(stops[i + 1] - center),
    ]),
  };
}

/** 한 방향 화살표의 움직임. 같은 방향이 이어지면 사이에서 옅어지기만 한다. */
export function turnHintTracks(
  turns: CrownTurn[],
  direction: CrownTurn['direction']
): HintTracks {
  const [from, to] = direction === 'up' ? ['16%', '-28%'] : ['-19%', '28%'];
  const opacity: MotionTrack<number> = { input: [], output: [] };
  const y: MotionTrack<string> = { input: [], output: [] };

  turns.forEach(({ range: [start, end], direction: current }, i) => {
    if (current !== direction) return;

    const isRepeat = turns[i - 1]?.direction === direction;
    const willRepeat = turns[i + 1]?.direction === direction;

    if (i > 0 && !isRepeat) {
      opacity.input.push(round(start - 0.04));
      opacity.output.push(0);
    }
    opacity.input.push(start, end);
    opacity.output.push(1, 1);

    if (willRepeat) {
      opacity.input.push(round((end + turns[i + 1].range[0]) / 2));
      opacity.output.push(0.25);
    } else {
      opacity.input.push(round(end + 0.04));
      opacity.output.push(0);
    }

    y.input.push(start, end);
    y.output.push(from, to);
  });

  return { opacity, y };
}
