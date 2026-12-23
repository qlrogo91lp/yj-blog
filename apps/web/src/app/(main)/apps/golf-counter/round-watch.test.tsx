import { act, render, screen } from '@testing-library/react';
import { type MotionValue, motionValue } from 'framer-motion';
import { HeroWatchAction } from './_actions/hero-watch.action';
import { ScreenNamesAction } from './_actions/screen-names.action';
import { CountArea } from './_areas/count.area';
import { scorecardTurns } from './_utils/golf-motion';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
  ),
}));

let setInView: (isInView: boolean) => void;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        let target: Element;
        setInView = (isIntersecting) =>
          callback(
            [{ isIntersecting, target } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver
          );
        this.observe = (element) => {
          target = element;
        };
      }
      observe: (element: Element) => void;
      unobserve() {}
      disconnect() {}
    }
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const title = () => screen.getByTestId('counter-title').textContent;
const wait = (seconds: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(seconds * 1000);
  });
const filled = (id: 'ring-slots' | 'ring-overflow') =>
  [...screen.getByTestId(id).children]
    .map((el) => el.getAttribute('data-kind'))
    .filter((kind) => kind !== 'empty');

describe('HeroWatchAction', () => {
  it('보이는 동안 총타수와 오버파가 함께 바뀌고, 화면 밖에서는 멈췄다가 이어진다', async () => {
    render(<HeroWatchAction label="타수" />);
    expect(title()).toBe('Hole 12 · 51');
    expect(filled('ring-slots')).toEqual(['swing', 'swing', 'putt', 'putt']);

    await wait(20);
    expect(title()).toBe('Hole 12 · 51');

    act(() => setInView(true));
    await wait(1.6);
    expect(title()).toBe('Hole 12 · 47');
    expect(screen.getByText('+5')).toBeInTheDocument();
    expect(filled('ring-slots')).toEqual([]);
    // 한 타도 없으면 되돌릴 것이 없다
    expect(screen.queryByTestId('counter-undo')).not.toBeInTheDocument();

    await wait(2);
    expect(title()).toBe('Hole 12 · 48');
    expect(screen.getByText('+2')).toBeInTheDocument();
    expect(filled('ring-slots')).toEqual(['swing']);
    expect(screen.getByTestId('counter-undo')).toBeInTheDocument();

    act(() => setInView(false));
    await wait(20);
    expect(title()).toBe('Hole 12 · 48');

    act(() => setInView(true));
    await wait(1.5);
    expect(title()).toBe('Hole 12 · 49');
  });
});

describe('CountArea', () => {
  it('파를 고르고, 잘못 누른 타수를 되돌리면 바깥 줄이 사라진다', async () => {
    render(<CountArea />);
    expect(title()).toBe('Hole 4 · 18');

    act(() => setInView(true));
    await wait(1.1);
    expect(screen.getByTestId('par-screen')).toBeInTheDocument();
    expect(screen.queryByTestId('counter-screen')).not.toBeInTheDocument();
    expect(screen.getByText(/^Nine or eighteen/)).toHaveClass(
      'text-golf-green'
    );

    await wait(1.8);
    await wait(0.3);
    expect(title()).toBe('Hole 4 · 13');

    for (const seconds of [1.2, 1, 1, 1.2, 1.2, 1, 1]) await wait(seconds);
    expect(title()).toBe('Hole 4 · 19');
    expect(filled('ring-overflow')).toEqual(['putt']);

    await wait(1.7);
    expect(title()).toBe('Hole 4 · 18');
    expect(filled('ring-overflow')).toEqual([]);
    expect(screen.getByText('Undo a miscount with one tap')).toHaveClass(
      'text-golf-green'
    );
  });
});

describe('ScreenNamesAction', () => {
  const names = ['Counter', 'Holes 1–9', 'Holes 10–18'];
  const current = () => screen.getByRole('listitem', { current: 'step' });

  it('건너뛰거나 되감아도 진행도에 맞는 이름이 켜진다', () => {
    const progress: MotionValue<number> = motionValue(0);
    render(
      <ScreenNamesAction
        names={names}
        turns={scorecardTurns}
        progress={progress}
      />
    );
    expect(current()).toHaveTextContent('Counter');

    for (const [value, name] of [
      [1, 'Holes 10–18'],
      [0.47, 'Holes 1–9'],
      [0.1, 'Counter'],
    ] as const) {
      act(() => progress.set(value));
      expect(current()).toHaveTextContent(name);
    }
  });
});
