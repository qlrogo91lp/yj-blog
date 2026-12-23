import { act, render, screen } from '@testing-library/react';
import { type MotionValue, motionValue } from 'framer-motion';
import {
  ScrollWatchAction,
  type ScrollWatchScreens,
  ScrollWatchValueAction,
} from './scroll-watch.action';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
  ),
}));

const image = (src: string) => ({ src, alt: src, width: 422, height: 514 });

/** 값을 바꾸고 framer-motion이 다음 프레임에 그릴 때까지 기다린다. */
async function moveTo(progress: MotionValue<number>, value: number) {
  await act(async () => {
    progress.set(value);
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
}

describe('ScrollWatchAction — 세 장 넘기기', () => {
  const screens: ScrollWatchScreens = {
    pages: [
      { id: 'counter', content: <p>Hole 12</p> },
      { image: image('/front-nine.webp'), turn: [0.08, 0.4] },
      { image: image('/back-nine.webp'), turn: [0.54, 0.86] },
    ],
  };

  it('HTML 화면과 스크린샷을 섞어 순서대로 쌓는다', () => {
    render(
      <ScrollWatchAction
        label="세 장"
        screens={screens}
        progress={motionValue(0)}
        sizes="420px"
      />
    );
    const pages = screen.getByTestId('watch-pages');
    expect(pages.children).toHaveLength(3);
    expect(pages.children[0]).toHaveTextContent('Hole 12');
    expect(pages.children[1].querySelector('img')).toHaveAttribute(
      'src',
      '/front-nine.webp'
    );
    expect(pages.children[2].querySelector('img')).toHaveAttribute(
      'src',
      '/back-nine.webp'
    );
    expect(screen.queryByTestId('watch-toggled')).not.toBeInTheDocument();
    expect(screen.queryByTestId('watch-pulse')).not.toBeInTheDocument();
  });

  it('가운데 장에서 멈췄다가 마지막 장까지 넘어가고, 되감으면 돌아온다', async () => {
    const progress = motionValue(0);
    render(
      <ScrollWatchAction
        label="세 장"
        screens={screens}
        progress={progress}
        sizes="420px"
      />
    );
    const pages = screen.getByTestId('watch-pages');

    for (const [value, transform] of [
      [0.4, 'translateY(-100%)'],
      [0.5, 'translateY(-100%)'],
      [1, 'translateY(-200%)'],
      [0.47, 'translateY(-100%)'],
      [0, 'none'],
    ] as const) {
      await moveTo(progress, value);
      expect(pages.style.transform).toBe(transform);
    }
  });
});

describe('ScrollWatchValueAction', () => {
  it('화면은 그대로 두고 크라운과 방향 화살표만 바꾼다', async () => {
    const progress = motionValue(0);
    render(
      <ScrollWatchValueAction
        label="값 바꾸기"
        turns={[
          { range: [0.1, 0.4], direction: 'up' },
          { range: [0.6, 0.9], direction: 'down' },
        ]}
        hintColors={{ up: '#30d158', down: '#ff9230' }}
        progress={progress}
        sizes="420px"
      >
        <p>30 : 15</p>
      </ScrollWatchValueAction>
    );
    const up = screen.getByTestId('watch-hint-up');
    const down = screen.getByTestId('watch-hint-down');

    expect(screen.getByRole('img', { name: '값 바꾸기' })).toHaveTextContent(
      '30 : 15'
    );
    expect(screen.queryByTestId('watch-pages')).not.toBeInTheDocument();
    expect(up.style.opacity).toBe('1');
    expect(down.style.opacity).toBe('0');

    await moveTo(progress, 0.75);
    expect(up.style.opacity).toBe('0');
    expect(down.style.opacity).toBe('1');
  });
});
