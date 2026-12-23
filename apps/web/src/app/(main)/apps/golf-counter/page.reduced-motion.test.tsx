import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { HeroWatchAction } from './_actions/hero-watch.action';
import { CountArea } from './_areas/count.area';
import { WatchArea } from './_areas/watch.area';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
  ),
}));

/**
 * framer-motion은 reduced-motion 상태를 모듈에 한 번만 저장하므로 파일을 나눠
 * 첫 렌더부터 켠 상태로 시작한다.
 */
beforeAll(() => {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList
  );
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private callback: IntersectionObserverCallback) {}
      observe(target: Element) {
        this.callback(
          [{ isIntersecting: true, target } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver
        );
      }
      unobserve() {}
      disconnect() {}
    }
  );
});

async function hydrate(element: React.ReactElement) {
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  document.body.appendChild(container);
  await act(async () => hydrateRoot(container, element));
  return container;
}

const find = (container: HTMLElement, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`);

describe('GolfCounter — 움직임 줄이기', () => {
  it('워치 구간은 고정하지 않고 스코어카드 1–9홀을 보여 준다', async () => {
    const container = await hydrate(<WatchArea />);

    expect(find(container, 'watch-pin')?.dataset.static).toBe('true');
    expect(find(container, 'watch-pages')?.style.transform).toBe(
      'translateY(-100%)'
    );
    expect(find(container, 'watch-hint-down')?.style.opacity).toBe('0');
    expect(container.querySelector('[aria-current]')?.textContent).toBe(
      'Holes 1–9'
    );
  });

  it('첫 화면과 타수 세기는 시간이 지나도 링이 다 찬 모습이다', async () => {
    vi.useFakeTimers();
    const hero = await hydrate(<HeroWatchAction label="타수" />);
    const count = await hydrate(<CountArea />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });
    vi.useRealTimers();

    expect(find(hero, 'counter-title')?.textContent).toBe('Hole 12 · 51');
    expect(find(count, 'counter-title')?.textContent).toBe('Hole 4 · 18');
    for (const container of [hero, count]) {
      expect(container.querySelector('[data-kind="empty"]')?.closest('g')).toBe(
        find(container, 'ring-overflow')
      );
      expect(find(container, 'tap-dot')).toBeNull();
    }
  });
});
