import '@testing-library/jest-dom';

// 서버 코드 테스트는 `// @vitest-environment node`로 돌리며 window가 없다
if (typeof window !== 'undefined') {
  // jsdom은 matchMedia를 구현하지 않으므로 전역 mock 추가
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });

  // jsdom은 IntersectionObserver를 구현하지 않으므로 전역 mock 추가
  class MockIntersectionObserver {
    constructor(public callback: IntersectionObserverCallback) {}
    observe() {
      return null;
    }
    disconnect() {
      return null;
    }
    unobserve() {
      return null;
    }
  }

  Object.defineProperty(window, 'IntersectionObserver', {
    writable: true,
    configurable: true,
    value: MockIntersectionObserver,
  });

  // jsdom은 ResizeObserver를 구현하지 않으므로 전역 mock 추가
  class MockResizeObserver {
    constructor(public callback: ResizeObserverCallback) {}
    observe() {
      return null;
    }
    disconnect() {
      return null;
    }
    unobserve() {
      return null;
    }
  }

  Object.defineProperty(window, 'ResizeObserver', {
    writable: true,
    configurable: true,
    value: MockResizeObserver,
  });
}
