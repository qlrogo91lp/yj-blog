import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { HeroWatchAction } from './_actions/hero-watch.action';
import { RulesArea } from './_areas/rules.area';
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

describe('Ralli — 움직임 줄이기', () => {
  it('워치 구간은 고정하지 않고 30 : 15 화면을 보여 준다', async () => {
    const container = await hydrate(<WatchArea />);

    expect(find(container, 'watch-pin')?.dataset.static).toBe('true');
    expect(find(container, 'score-screen')?.textContent).toContain('MEOPP3015');
    expect(find(container, 'watch-hint-up')?.style.opacity).toBe('0');
    expect(find(container, 'watch-hint-down')?.style.opacity).toBe('0');
    expect(find(container, 'guide-up')?.style.opacity).toBe('0');
    expect(find(container, 'guide-down')?.style.opacity).toBe('0');
  });

  it('첫 화면과 새 경기 화면은 시간이 지나도 멈춰 있다', async () => {
    vi.useFakeTimers();
    const hero = await hydrate(<HeroWatchAction label="점수" />);
    const rules = await hydrate(<RulesArea />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });
    vi.useRealTimers();

    expect(find(hero, 'score-screen')?.textContent).toContain('MEOPP3015');
    expect(find(rules, 'format-games')?.dataset.games).toBe('4');
    expect(find(rules, 'format-no-ad')?.dataset.on).toBe('true');
    expect(find(rules, 'format-match-tiebreak')?.dataset.on).toBe('true');
    expect(find(rules, 'tap-dot')).toBeNull();
  });
});
