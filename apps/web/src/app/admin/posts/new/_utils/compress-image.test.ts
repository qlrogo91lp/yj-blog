import { afterEach, describe, expect, it, vi } from 'vitest';
import { compressImage, getUploadSize, isCompressible } from './compress-image';

function fileOf(type: string, size = 10) {
  return new File([new Uint8Array(size)], `x.${type.split('/')[1]}`, { type });
}

describe('isCompressible', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])(
    '%s 는 압축 대상',
    (type) => {
      expect(isCompressible(fileOf(type))).toBe(true);
    }
  );
  it.each(['image/gif', 'image/svg+xml', 'image/avif', 'text/plain'])(
    '%s 는 대상 아님',
    (type) => {
      expect(isCompressible(fileOf(type))).toBe(false);
    }
  );
});

describe('compressImage', () => {
  it('대상이 아니면 원본을 그대로 돌려준다', async () => {
    const gif = fileOf('image/gif');
    expect(await compressImage(gif)).toBe(gif);
  });

  it('createImageBitmap이 없거나 실패하면 원본을 돌려준다 (jsdom)', async () => {
    const png = fileOf('image/png');
    expect(await compressImage(png)).toBe(png);
  });

  it('압축 결과가 원본보다 크면 원본을 돌려준다', async () => {
    const png = fileOf('image/png', 4);
    const bitmap = { width: 10, height: 10, close: vi.fn() };
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));
    const toBlob = vi.fn((cb: (b: Blob | null) => void) =>
      cb(new Blob([new Uint8Array(100)], { type: 'image/webp' }))
    );
    const getContext = vi.fn(() => ({ drawImage: vi.fn() }));
    vi.spyOn(document, 'createElement').mockImplementation(
      () =>
        ({
          width: 0,
          height: 0,
          getContext,
          toBlob,
        }) as unknown as HTMLCanvasElement
    );
    expect(await compressImage(png)).toBe(png);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('압축 결과가 더 작으면 webp File을 돌려준다', async () => {
    const png = fileOf('image/png', 1000);
    const bitmap = { width: 3200, height: 1600, close: vi.fn() };
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));
    const drawImage = vi.fn();
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toBlob: (cb: (b: Blob | null) => void) =>
        cb(new Blob([new Uint8Array(10)], { type: 'image/webp' })),
    };
    vi.spyOn(document, 'createElement').mockImplementation(
      () => canvas as unknown as HTMLCanvasElement
    );
    const out = await compressImage(png);
    expect(out.type).toBe('image/webp');
    expect(out.name).toBe('x.webp');
    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(800);
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 1600, 800);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
});

describe('WebP를 만들지 못하거나 HEIC를 여는 브라우저 (Safari)', () => {
  /** 만들 수 있는 형식이 아니면 PNG를 준다 */
  function stubCanvas(supported: string[]) {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn().mockResolvedValue({ width: 4000, height: 3000, close: vi.fn() })
    );
    const canvas = {
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: (done: (b: Blob | null) => void, type: string) =>
        done(
          new Blob([new Uint8Array(10)], {
            type: supported.includes(type) ? type : 'image/png',
          })
        ),
    };
    vi.spyOn(document, 'createElement').mockImplementation(
      () => canvas as unknown as HTMLCanvasElement
    );
    return canvas;
  }
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([
    ['image/jpeg', 'x.jpg', 'image/jpeg'],
    ['image/png', 'x.png', 'image/png'],
  ])('%s는 이름과 형식이 맞는 %s로 줄인다', async (type, name, outType) => {
    stubCanvas(['image/jpeg']);
    const out = await compressImage(fileOf(type, 1000));
    expect([out.name, out.type, out.size]).toEqual([name, outType, 10]);
  });

  it.each([
    ['형식을 알려 주는', new File(['x'], 'x.HEIC', { type: 'image/heic' })],
    ['형식이 빈', new File(['x'], 'x.heic')],
  ])('%s HEIC는 원본보다 커도 JPG로 바꾼다', async (_, file) => {
    const canvas = stubCanvas(['image/jpeg', 'image/webp']);
    const out = await compressImage(file);
    expect([out.name, out.type]).toEqual(['x.jpg', 'image/jpeg']);
    expect(canvas).toMatchObject({ width: 1600, height: 1200 });
  });

  it('바꾸지 못한 HEIC는 그대로 올리지 않는다', async () => {
    await expect(compressImage(fileOf('image/heic'))).rejects.toThrow();
  });
});

describe('getUploadSize', () => {
  it('줄이는 사진은 줄인 뒤의 크기, 나머지는 원본 크기를 준다', () => {
    const size = { width: 1200, height: 4000 };
    expect(getUploadSize(fileOf('image/png'), size)).toEqual({
      width: 480,
      height: 1600,
    });
    expect(getUploadSize(fileOf('image/gif'), size)).toEqual(size);
    const small = { width: 300, height: 200 };
    expect(getUploadSize(fileOf('image/png'), small)).toEqual(small);
  });
});
