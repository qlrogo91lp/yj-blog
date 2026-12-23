import { act, render, screen } from '@testing-library/react';
import { HeroWatchAction } from './hero-watch.action';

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
        setInView = (isIntersecting) =>
          callback(
            [{ isIntersecting, target } as IntersectionObserverEntry],
            this as unknown as IntersectionObserver
          );
        let target: Element;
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

const score = () => screen.getByTestId('score-screen').textContent;
const wait = (seconds: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(seconds * 1000);
  });

describe('HeroWatchAction', () => {
  it('보이는 동안 점수가 차례로 오르고, 화면 밖에서는 멈췄다가 이어진다', async () => {
    render(<HeroWatchAction label="점수" />);
    expect(score()).toContain('MEOPP3015');

    await wait(10);
    expect(score()).toContain('MEOPP3015');

    act(() => setInView(true));
    await wait(2.1);
    expect(score()).toContain('MEOPP4015');

    act(() => setInView(false));
    await wait(10);
    expect(score()).toContain('MEOPP4015');

    act(() => setInView(true));
    await wait(2.1);
    expect(score()).toContain('5:3MEOPP00');
    await wait(3);
    expect(score()).toContain('4:3MEOPP00');
  });

  it('누르는 자리가 다음 점수 쪽에 보인다', async () => {
    render(<HeroWatchAction label="점수" />);
    expect(screen.queryByTestId('tap-dot')).not.toBeInTheDocument();

    act(() => setInView(true));
    await wait(2.1);
    expect(screen.getAllByTestId('tap-dot')).toHaveLength(2);
  });
});
