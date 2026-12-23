import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
};

/**
 * HTML로 그리는 워치 화면의 바탕. 앱에서 찍은 422 x 514 화면의 1px을 `--spacing` 한 칸으로
 * 써서 워치 폭이 바뀌어도 같은 비율로 커지고 작아진다. 시계와 아래쪽 점은 늘 같은 자리다.
 */
export function WatchCanvas({ children }: Props) {
  return (
    <div className="[container-type:size] size-full bg-black">
      <div className="app-screen relative mx-auto h-full w-422 leading-none text-white [--spacing:calc(100cqh/514)]">
        <span className="absolute top-40 right-35 text-[calc(33*var(--spacing))] font-medium tracking-[-0.02em]">
          9:41
        </span>
        {children}
        <span className="absolute inset-x-0 top-498 flex justify-center gap-10">
          <span className="size-12 rounded-full bg-[#3c3c3c]" />
          <span className="size-12 rounded-full bg-white" />
          <span className="size-12 rounded-full bg-[#3c3c3c]" />
        </span>
      </div>
    </div>
  );
}
