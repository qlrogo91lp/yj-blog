import { type MouseEvent, useState } from 'react';

const followUpMs = 400;

/** 지우기 버튼을 마지막으로 누른 때. 아래 사진의 버튼이 그 자리로 올라오면 새로 뜨지 않으므로 이것도 본다 */
let lastPressedAt = -Infinity;

/**
 * 두 번 누르기의 두 번째가 그 자리에 새로 뜨거나 올라온 버튼에 온 것인지 확인하는 함수를 준다.
 * iPhone은 두 번 두드려도 detail이 늘 1이라 지난 시간도 본다. 키보드(detail 0)는 거르지 않는다.
 */
export function useFollowUpPress() {
  const [shownAt] = useState(() => performance.now());
  return ({ detail, timeStamp }: MouseEvent) => {
    if (detail === 0) return false;
    const isFollowUp =
      detail > 1 ||
      performance.now() - shownAt < followUpMs ||
      timeStamp - lastPressedAt < followUpMs;
    lastPressedAt = timeStamp;
    return isFollowUp;
  };
}
