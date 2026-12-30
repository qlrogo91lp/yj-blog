type PopStateGuard = (event: PopStateEvent) => void;

let guard: PopStateGuard | null = null;

/** 뒤로 가기와 앞으로 가기를 먼저 살펴볼 함수를 정한다. 돌려받은 함수로 해제한다 */
export function setPopStateGuard(next: PopStateGuard) {
  guard = next;
  return () => {
    if (guard === next) guard = null;
  };
}

/**
 * window에 온 popstate는 capture 여부와 상관없이 등록한 순서대로 실행된다. Next.js는 hydration 때
 * 등록하고 이벤트를 받는 즉시 화면을 바꾸므로, 그보다 먼저 실행되는 instrumentation-client에서 부른다.
 */
export function installPopStateGuard() {
  window.addEventListener('popstate', (event) => guard?.(event), {
    capture: true,
  });
}
