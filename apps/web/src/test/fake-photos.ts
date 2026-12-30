import { vi } from 'vitest';

/** 이름이 broken으로 시작하는 파일은 열리지 않는다 */
const sizes: Record<string, [number, number]> = {
  tall: [1200, 2400],
  small: [300, 200],
};

export const photoFile = (name: string, type = 'image/png') =>
  new File(['photo'], name, { type });

/**
 * jsdom에 없는 임시 주소와 사진 읽기를 흉내 낸다. 해제하지 않은 임시 주소가 `live`에 남는다.
 * `holdImages()`를 부르면 `release()`할 때까지 사진이 열리지 않는다.
 */
export function stubPhotos() {
  const live = new Map<string, string>();
  let count = 0;
  let gate: Promise<void> | null = null;

  URL.createObjectURL = vi.fn((file: File) => {
    const url = `blob:test/${++count}`;
    live.set(url, file.name);
    return url;
  }) as typeof URL.createObjectURL;
  URL.revokeObjectURL = vi.fn((url: string) => void live.delete(url));

  class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    naturalWidth = 0;
    naturalHeight = 0;
    set src(url: string) {
      const name = live.get(url) ?? url;
      const [width, height] = sizes[name.split('.')[0]] ?? [2400, 1800];
      void Promise.resolve(gate).then(() => {
        if (name.startsWith('broken')) return this.onerror?.();
        this.naturalWidth = width;
        this.naturalHeight = height;
        this.onload?.();
      });
    }
  }
  vi.stubGlobal('Image', FakeImage);

  return {
    live,
    holdImages: () => {
      let release = () => {};
      gate = new Promise<void>((resolve) => (release = resolve));
      return () => {
        gate = null;
        release();
      };
    },
  };
}
