'use client';

import { useIsMobile } from './useIsMobile';
import { useSectionProgress } from './useSectionProgress';

/**
 * `app-landing.css`의 `pinned` 변형과 같은 기준이다. 높이만 보면 세로로 든 작은 폰에서
 * 주소창이 접히고 펴질 때마다 기준을 넘나들어 구간 길이가 바뀌므로 방향도 함께 본다.
 */
const lowLandscapeQuery = '(orientation: landscape) and (max-height: 559px)';

/**
 * 화면을 고정하고 스크롤로 움직이는 구간의 진행도.
 *
 * "움직임 줄이기"를 켰거나, 가로로 든 폰처럼 화면이 낮아 한 번에 다 담을 수 없으면
 * `isStatic`이다. 배치는 CSS의 `pinned:`가 정해 스크립트가 뜨기 전에도 맞고,
 * `isStatic`은 멈춘 그림으로 바꾸는 데만 쓴다. 두 기준은 같아야 한다.
 */
export function usePinnedSection() {
  const { ref, progress, isStatic: isReduced } = useSectionProgress();
  const isShort = useIsMobile(lowLandscapeQuery);

  return { ref, progress, isStatic: isReduced || isShort };
}
