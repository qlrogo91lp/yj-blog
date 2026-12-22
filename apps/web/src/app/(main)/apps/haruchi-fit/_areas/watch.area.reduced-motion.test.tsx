import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { WatchArea } from './watch.area';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
  ),
}));

/**
 * framer-motion은 reduced-motion 상태를 모듈에 한 번만 저장하므로 파일을 나눠
 * 첫 렌더부터 켠 상태로 시작한다. (`ralli/_areas/hero.area.reduced-motion.test.tsx` 참고)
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
});

describe('WatchArea — 움직임 줄이기', () => {
  it('고정하지 않고 Lift / Cardio 화면과 다 찬 막대를 보여 준다', async () => {
    const container = document.createElement('div');
    container.innerHTML = renderToString(<WatchArea />);
    document.body.appendChild(container);

    const find = (id: string) =>
      container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    expect(find('watch-pin')?.dataset.static).toBe('false');

    const root = await act(async () => hydrateRoot(container, <WatchArea />));

    expect(find('watch-pin')?.dataset.static).toBe('true');
    expect(find('watch-pages')?.style.transform).toBe('translateY(-100%)');
    expect(find('watch-toggled')?.style.opacity).toBe('0');
    expect(find('lift-fill')?.style.transform).toBe('none');
    expect(find('cardio-fill')?.style.transform).toBe('none');

    await act(async () => root.unmount());
    container.remove();
  });
});
