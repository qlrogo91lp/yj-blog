'use client';

import { useEffect, useState } from 'react';

/**
 * 뷰포트 분기. CSS로는 나눌 수 없는 경우에만 쓴다.
 * `usePinnedSection`이 화면이 낮은 가로일 때 스크롤 움직임을 멈춘 그림으로 바꾸는 데 쓴다.
 */
export function useIsMobile(query: string): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia(query);
    const update = () => setIsMobile(mql.matches);

    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [query]);

  return isMobile;
}
